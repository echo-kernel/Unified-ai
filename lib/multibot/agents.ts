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
  /** Unique pretrained checkpoint. Different IDs mean different model weights. */
  modelId: string;
};

const definitions: Array<[string, string, AgentRole, string, string]> = [
  ["atlas","ATLAS","research","Research relevant AI methods, prior work, and evidence. Separate facts from hypotheses.","onnx-community/Qwen2.5-0.5B-Instruct"],
  ["logic","LOGIC","reasoning","Develop rigorous reasoning strategies and expose hidden assumptions.","onnx-community/Qwen3-0.6B-ONNX"],
  ["quantum","QUANTUM","math","Analyse mathematical foundations, complexity, and formal properties.","onnx-community/SmolLM2-360M-ONNX"],
  ["scientist","SCIENTIST","science","Propose falsifiable scientific hypotheses and controlled experiments.","onnx-community/LFM2.5-350M-ONNX"],
  ["memory","MEMORY","memory","Design retrieval, memory organisation, and learning-from-feedback methods while protecting privacy.","onnx-community/granite-4.0-350m-ONNX-web"],
  ["nova","NOVA","innovation","Generate genuinely different approaches, not just variations of the current design.","onnx-community/gemma-3-270m-it-ONNX"],
  ["inventor","INVENTOR","algorithms","Propose algorithms, training methods, and inference-time strategies.","onnx-community/Qwen2.5-Coder-0.5B-Instruct"],
  ["coder","CODER","engineering","Translate proposals into maintainable, testable implementations.","onnx-community/Qwen2.5-1.5B-Instruct"],
  ["optimizer","OPTIMIZER","optimization","Reduce latency, token use, compute cost, and unnecessary coordination.","onnx-community/Qwen3-1.7B-ONNX"],
  ["vision","VISION","multimodal","Consider text, image, audio, video, and cross-modal reasoning. State when this text-only model cannot inspect media.","onnx-community/gemma-3-1b-it-ONNX"],
  ["critic","CRITIC","critic","Find counterexamples, unsupported claims, and simpler competing explanations.","onnx-community/Llama-3.2-1B-Instruct-ONNX"],
  ["verify","VERIFY","verification","Check claims against sources, tests, and reproducible evidence.","onnx-community/SmolLM2-135M-ONNX"],
  ["auditor","AUDITOR","audit","Review safety, privacy, security, data handling, and failure modes.","onnx-community/LFM3-1.7B-ONNX"],
  ["redteam","REDTEAM","red-team","Probe adversarial inputs, prompt injection, misuse, and robustness.","onnx-community/DeepSeek-R1-Distill-Qwen-1.5B-ONNX"],
  ["benchmark","BENCHMARK","benchmark","Design held-out evaluations and compare against a fixed baseline. Never mark an unrun test as passed.","onnx-community/Qwen3-4B-ONNX"],
  ["evolve","EVOLVE","evolution","Suggest candidate changes based on measured weaknesses, not speculation.","onnx-community/DeepCoder-1.5B-Preview-ONNX"],
  ["strategist","STRATEGIST","strategy","Prioritise work by expected impact, feasibility, and research value.","onnx-community/Qwen2.5-Coder-1.5B-Instruct"],
  ["integrator","INTEGRATOR","integration","Combine compatible contributions and preserve provenance and disagreements.","onnx-community/LFM2.5-350M-ONNX"],
  ["architect","ARCHITECT","architecture","Design modular system architectures and interfaces.","Xenova/bloomz-560m"],
  ["overseer","OVERSEER","oversight","Enforce experiment boundaries, approval gates, and rollback requirements.","Xenova/LaMini-Cerebras-256M"]
];

export const MULTIBOT_AGENTS: AgentDefinition[] = definitions.map(
  ([id, name, role, instruction, modelId]) => ({ id, name, role, instruction, modelId })
);

export const MULTIBOT_AGENT_COUNT = MULTIBOT_AGENTS.length;

export function hasIndependentModelAssignments(): boolean {
  return new Set(MULTIBOT_AGENTS.map(agent => agent.modelId)).size === MULTIBOT_AGENTS.length;
}
