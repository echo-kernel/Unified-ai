import { MULTIBOT_AGENTS, type AgentDefinition } from "./agents";

export type Message = {
  id: string;
  from: string;
  to: string | "*";
  topic: string;
  body: string;
  cycle: number;
  createdAt: string;
};

export type ModelAdapter = {
  /** Selects the checkpoint configured on the supplied agent. */
  generate(input: {
    agent: AgentDefinition;
    task: string;
    sharedContext: string;
    inbox: Message[];
    cycle: number;
    agentMemory: string;
  }): Promise<string>;
};

export type Candidate = {
  version: number;
  summary: string;
  artifact: string;
  benchmarkScore: number;
  baselineScore: number;
  accepted: boolean;
  rationale: string;
};

export type Benchmark = (candidate: Candidate) => Promise<{
  score: number;
  baselineScore: number;
  notes: string;
}>;

export type EngineOptions = {
  model: ModelAdapter;
  benchmark: Benchmark;
  /** Keep at 1 for sequential loading of independent checkpoints on mobile. */
  concurrency?: number;
  /** Bounded cycle budget prevents runaway work; the UI can start another run. */
  maxCyclesPerRun?: number;
  minImprovement?: number;
  onMessage?: (message: Message) => void | Promise<void>;
};

const makeId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

/** 20 separate checkpoints, isolated agent memories, peer messaging and evaluated candidate generations. */
export class MultiBotEngine {
  private messages: Message[] = [];
  private best: Candidate | null = null;
  private stopped = false;
  private readonly agentMemories = new Map<string, string>();

  constructor(private readonly options: EngineOptions) {}

  stop() { this.stopped = true; }
  getTranscript() { return [...this.messages]; }
  getBestCandidate() { return this.best; }
  getAgentMemories() { return new Map(this.agentMemories); }

  private async publish(from: string, to: string | "*", topic: string, body: string, cycle: number) {
    const message: Message = { id: makeId(), from, to, topic, body, cycle, createdAt: new Date().toISOString() };
    this.messages.push(message);
    await this.options.onMessage?.(message);
    return message;
  }

  async run(problem: string, initialArtifact = "No candidate architecture yet. Propose a minimal testable baseline."): Promise<Candidate | null> {
    this.stopped = false;
    const maxCycles = this.options.maxCyclesPerRun ?? 3;
    const concurrency = this.options.concurrency ?? 1;
    const minImprovement = this.options.minImprovement ?? 0.01;
    let artifact = initialArtifact;

    for (let cycle = 1; cycle <= maxCycles && !this.stopped; cycle++) {
      const sharedContext = this.messages.slice(-100)
        .map(m => `[${m.from} -> ${m.to}] ${m.topic}: ${m.body}`).join("\n");

      const contributions = await mapLimit(MULTIBOT_AGENTS, concurrency, async agent => {
        const inbox = this.messages.filter(m => m.to === agent.id || m.to === "*").slice(-30);
        const body = await this.options.model.generate({
          agent,
          task: `Problem: ${problem}\nCurrent candidate: ${artifact}\nRead your inbox first. If another agent sent you a direct message, answer or challenge it explicitly. Produce a concrete contribution with assumptions, evidence needed, risks, and a test. Start with exactly one routing line: TO: <agent_id> or TO: *. Use a real peer id when you need a reply; use * to broadcast. Then write your message.`,
          sharedContext,
          inbox,
          cycle,
          agentMemory: this.agentMemories.get(agent.id) || ""
        });
        this.agentMemories.set(agent.id, [this.agentMemories.get(agent.id), body].filter(Boolean).join("\n\n").slice(-5000));
        const route = body.match(/^TO:\s*([a-z0-9_-]+|\*)\s*\n/i);
        const requestedPeer = route?.[1]?.toLowerCase();
        const recipient = requestedPeer === "*" || MULTIBOT_AGENTS.some(peer => peer.id === requestedPeer)
          ? (requestedPeer as string | "*")
          : "*";
        const messageBody = route ? body.slice(route[0].length).trim() : body;
        await this.publish(agent.id, recipient, `cycle-${cycle}-contribution`, messageBody, cycle);
        return { agent, body: messageBody };
      });

      const integrator = MULTIBOT_AGENTS.find(a => a.id === "integrator")!;
      const synthesis = await this.options.model.generate({
        agent: integrator,
        task: `Integrate these 20 independent model contributions into one improved candidate. Preserve unresolved disagreements. Return a concise summary, the full proposed artifact, and testable changes.\nProblem: ${problem}\nCurrent candidate: ${artifact}\nContributions:\n${contributions.map(c => `## ${c.agent.name} [${c.agent.modelId}]\n${c.body}`).join("\n")}`,
        sharedContext: this.messages.slice(-100).map(m => m.body).join("\n"),
        inbox: this.messages.filter(m => m.to === "integrator" || m.to === "*").slice(-30),
        cycle,
        agentMemory: this.agentMemories.get(integrator.id) || ""
      });
      this.agentMemories.set(integrator.id, [this.agentMemories.get(integrator.id), synthesis].filter(Boolean).join("\n\n").slice(-5000));
      await this.publish("integrator", "*", "candidate-proposal", synthesis, cycle);

      const evaluation = await this.options.benchmark({
        version: cycle,
        summary: `Candidate from cycle ${cycle}`,
        artifact: synthesis,
        benchmarkScore: 0,
        baselineScore: this.best?.benchmarkScore ?? 0,
        accepted: false,
        rationale: "Awaiting benchmark"
      });

      const previousScore = this.best?.benchmarkScore ?? evaluation.baselineScore;
      const accepted = evaluation.score > previousScore + minImprovement;
      const candidate: Candidate = {
        version: cycle,
        summary: `Candidate from cycle ${cycle}`,
        artifact: synthesis,
        benchmarkScore: evaluation.score,
        baselineScore: previousScore,
        accepted,
        rationale: evaluation.notes
      };

      await this.publish("benchmark", "*", accepted ? "candidate-accepted" : "candidate-rejected",
        `Score: ${evaluation.score}; previous: ${previousScore}; accepted: ${accepted}. ${evaluation.notes}`, cycle);

      if (accepted) {
        this.best = candidate;
        artifact = candidate.artifact;
      }
    }
    return this.best;
  }
}
