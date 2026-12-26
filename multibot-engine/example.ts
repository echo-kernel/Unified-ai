import { runMultiBot } from "./engine";
import type { ModelConfig } from "./providers";

// Server-side only. Populate secrets from environment variables in your host application.
const models: ModelConfig[] = [
  { kind: "gemini", model: process.env.GEMINI_MODEL || "gemini-2.5-flash", apiKey: process.env.GEMINI_API_KEY || "" },
  { kind: "openai-compatible", model: process.env.OPENAI_MODEL || "gpt-4.1-mini", apiKey: process.env.OPENAI_API_KEY || "", baseUrl: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1" }
];

export async function researchAIImprovement(objective: string) {
  return runMultiBot(objective, {
    models,
    maxCycles: 3,
    maxAgentCallsPerCycle: 40,
    benchmark: async (candidate, baseline) => {
      // Replace this placeholder with a fixed, held-out evaluation suite.
      // Until then, fail closed: no candidate may be promoted on an invented score.
      return {
        passed: false,
        score: 0,
        metrics: {},
        notes: "No benchmark suite configured. Promotion intentionally blocked."
      };
    }
  });
}
