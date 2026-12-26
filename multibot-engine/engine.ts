import { AGENTS, type AgentDefinition } from "./agents";
import { generate, type ModelConfig, type ModelMessage } from "./providers";

export interface PeerMessage {
  id: string; from: string; to: string | "*"; topic: string; body: string; cycle: number; createdAt: string;
}
export interface Candidate { version: number; proposal: string; parentVersion: number | null; }
export interface BenchmarkResult { passed: boolean; score: number; metrics: Record<string, number>; notes: string; }
export interface CycleRecord {
  cycle: number; candidate: Candidate; benchmark?: BenchmarkResult; messages: PeerMessage[];
  errors: Array<{ agent: string; error: string }>;
}
export interface MultiBotConfig {
  models: ModelConfig[];
  maxCycles?: number;
  maxAgentCallsPerCycle?: number;
  signal?: AbortSignal;
  onEvent?: (event: { type: string; cycle: number; detail: unknown }) => void;
  benchmark: (candidate: Candidate, baseline: Candidate | null, signal?: AbortSignal) => Promise<BenchmarkResult>;
}
export interface MultiBotResult { best: Candidate; bestBenchmark: BenchmarkResult; history: CycleRecord[]; }
type AgentOutput = { agent: AgentDefinition; text: string };

function routeModel(agentIndex: number, models: ModelConfig[]): ModelConfig {
  if (!models.length) throw new Error("Configure at least one model provider.");
  return models[agentIndex % models.length];
}
function id(): string { return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`; }

export async function runMultiBot(problem: string, config: MultiBotConfig): Promise<MultiBotResult> {
  if (!problem.trim()) throw new Error("A research objective is required.");
  if (!config.benchmark) throw new Error("A real benchmark callback is required; model self-scores cannot approve versions.");
  const maxCycles = Math.max(1, Math.min(config.maxCycles ?? 3, 20));
  const perCycle = Math.max(20, Math.min(config.maxAgentCallsPerCycle ?? 40, 80));
  const bus: PeerMessage[] = [];
  const history: CycleRecord[] = [];
  let best: Candidate | null = null;
  let bestBenchmark: BenchmarkResult | null = null;
  let current = "No candidate exists yet. Propose an initial AI architecture or research plan for the objective.";
  let version = 0;

  for (let cycle = 1; cycle <= maxCycles; cycle++) {
    if (config.signal?.aborted) throw new Error("MULTIBOT run cancelled.");
    const record: CycleRecord = { cycle, candidate: { version: version + 1, proposal: "", parentVersion: best?.version ?? null }, messages: [], errors: [] };
    const outputs: AgentOutput[] = [];
    const initialAgents = AGENTS.slice(0, 20);
    const initial = await Promise.all(initialAgents.map(async (agent, index) => {
      try {
        const messages: ModelMessage[] = [
          { role: "system", content: agent.systemPrompt },
          { role: "user", content: `Objective: ${problem}\n\nCurrent best candidate (if any):\n${best?.proposal ?? current}\n\nBenchmark evidence from prior best (if any):\n${bestBenchmark ? JSON.stringify(bestBenchmark) : "None"}\n\nWork independently. Provide: (1) useful findings, (2) a concrete improvement or critique, (3) evidence/experiment needed, (4) risks. Address another agent directly if useful.` }
        ];
        const text = await generate(routeModel(index, config.models), messages, config.signal);
        return { agent, text } as AgentOutput;
      } catch (e) {
        record.errors.push({ agent: agent.name, error: e instanceof Error ? e.message : String(e) });
        return null;
      }
    }));
    outputs.push(...initial.filter((x): x is AgentOutput => Boolean(x)));
    if (!outputs.length) throw new Error("All agent calls failed. Check provider configuration and quota.");

    // Peer-to-peer message bus: each agent can address any peer or broadcast.
    for (const output of outputs) {
      const message: PeerMessage = { id: id(), from: output.agent.id, to: "*", topic: "research-finding", body: output.text, cycle, createdAt: new Date().toISOString() };
      bus.push(message); record.messages.push(message);
    }
    config.onEvent?.({ type: "peer-broadcast", cycle, detail: { agents: outputs.length, messages: record.messages.length } });

    // Each available agent reads the shared peer findings and can challenge any peer.
    const peerContext = outputs.map(o => `[ ${o.agent.name} / ${o.agent.role} ]\n${o.text}`).join("\n\n---\n\n").slice(0, 50000);
    const reviews = await Promise.all(outputs.slice(0, Math.min(outputs.length, perCycle - outputs.length)).map(async (output, i) => {
      try {
        const peerMessages = outputs.filter(o => o.agent.id !== output.agent.id).map(o => ({ id: id(), from: o.agent.id, to: output.agent.id, topic: "peer-review", body: o.text, cycle, createdAt: new Date().toISOString() }));
        record.messages.push(...peerMessages);
        const text = await generate(routeModel(AGENTS.findIndex(a => a.id === output.agent.id), config.models), [
          { role: "system", content: output.agent.systemPrompt },
          { role: "user", content: `Review the other agents' work and your own first pass. You may directly challenge any agent. Identify agreements, contradictions, overlooked approaches, and propose a stronger contribution.\n\nPeer network:\n${peerContext}` }
        ], config.signal);
        return { agent: output.agent, text } as AgentOutput;
      } catch (e) {
        record.errors.push({ agent: output.agent.name + " peer review", error: e instanceof Error ? e.message : String(e) });
        return null;
      }
    }));
    const reviewOutputs = reviews.filter((x): x is AgentOutput => Boolean(x));
    const synthesis = await generate(routeModel(19, config.models), [
      { role: "system", content: AGENTS[18].systemPrompt + " You are responsible for integrating the strongest proposals into one coherent candidate." },
      { role: "user", content: `Research objective: ${problem}\nCurrent best: ${best?.proposal ?? "None"}\nPeer findings:\n${peerContext}\n\nPeer critiques and revisions:\n${reviewOutputs.map(o => `[${o.agent.name}]\n${o.text}`).join("\n\n")}\n\nProduce a concrete next-version proposal. Explicitly state what changes, what evidence supports it, what remains uncertain, and how to test it. Do not claim benchmark success.` }
    ], config.signal);

    const candidate: Candidate = { version: ++version, proposal: synthesis, parentVersion: best?.version ?? null };
    record.candidate = candidate;
    const benchmark = await config.benchmark(candidate, best, config.signal);
    record.benchmark = benchmark;
    history.push(record);
    config.onEvent?.({ type: "candidate-benchmarked", cycle, detail: { candidate, benchmark } });

    // Strict promotion: only benchmark-passing candidates with a strictly better score replace best.
    if (benchmark.passed && (!bestBenchmark || benchmark.score > bestBenchmark.score)) {
      best = candidate;
      bestBenchmark = benchmark;
      current = candidate.proposal;
      config.onEvent?.({ type: "best-version-promoted", cycle, detail: { version: candidate.version, score: benchmark.score } });
    } else {
      current = best?.proposal ?? candidate.proposal;
    }
  }
  if (!best || !bestBenchmark) throw new Error("No candidate passed the external benchmark. No new version was promoted.");
  return { best, bestBenchmark, history };
}
