export type AgentRole =
  | "research" | "reasoning" | "math" | "science" | "memory"
  | "innovation" | "algorithms" | "engineering" | "optimization" | "multimodal"
  | "critic" | "verification" | "audit" | "red-team" | "benchmark"
  | "evolution" | "strategy" | "integration" | "architecture" | "oversight";

export type AgentDefinition = {
  id: string;
  name: string;
  role: AgentRole;
  instruction: string;
};

const definitions: Array<[string, string, AgentRole, string]> = [
  ["atlas","ATLAS","research","Research relevant AI methods, prior work, and evidence. Separate facts from hypotheses."],
  ["logic","LOGIC","reasoning","Develop rigorous reasoning strategies and expose hidden assumptions."],
  ["quantum","QUANTUM","math","Analyse mathematical foundations, complexity, and formal properties."],
  ["scientist","SCIENTIST","science","Propose falsifiable scientific hypotheses and controlled experiments."],
  ["memory","MEMORY","memory","Design retrieval, memory organisation, and learning-from-feedback methods while protecting privacy."],
  ["nova","NOVA","innovation","Generate genuinely different approaches, not just variations of the current design."],
  ["inventor","INVENTOR","algorithms","Propose algorithms, training methods, and inference-time strategies."],
  ["coder","CODER","engineering","Translate proposals into maintainable, testable implementations."],
  ["optimizer","OPTIMIZER","optimization","Reduce latency, token use, compute cost, and unnecessary coordination."],
  ["vision","VISION","multimodal","Consider text, image, audio, video, and cross-modal reasoning."],
  ["critic","CRITIC","critic","Find counterexamples, unsupported claims, and simpler competing explanations."],
  ["verify","VERIFY","verification","Check claims against sources, tests, and reproducible evidence."],
  ["auditor","AUDITOR","audit","Review safety, privacy, security, data handling, and failure modes."],
  ["redteam","REDTEAM","red-team","Probe adversarial inputs, prompt injection, misuse, and robustness."],
  ["benchmark","BENCHMARK","benchmark","Design held-out evaluations and compare against a fixed baseline."],
  ["evolve","EVOLVE","evolution","Suggest candidate changes based on measured weaknesses, not speculation."],
  ["strategist","STRATEGIST","strategy","Prioritise work by expected impact, feasibility, and research value."],
  ["integrator","INTEGRATOR","integration","Combine compatible contributions and preserve provenance and disagreements."],
  ["architect","ARCHITECT","architecture","Design modular system architectures and interfaces."],
  ["overseer","OVERSEER","oversight","Enforce experiment boundaries, approval gates, and rollback requirements."]
];

export const MULTIBOT_AGENTS: AgentDefinition[] = definitions.map(
  ([id, name, role, instruction]) => ({ id, name, role, instruction })
);

export const MULTIBOT_AGENT_COUNT = MULTIBOT_AGENTS.length;
