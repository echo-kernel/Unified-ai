"use client";

import type { AgentDefinition } from "./agents";
import type { ModelAdapter } from "./engine";

export type BrowserModelOptions = {
  /** WASM works on more devices; WebGPU can be faster but needs browser/GPU support. */
  device?: "wasm" | "webgpu";
  onProgress?: (progress: { status?: string; progress?: number; file?: string }) => void;
};

type TextGenerator = (prompt: string, options?: Record<string, unknown>) => Promise<any>;

// One active model at a time: each agent loads its own checkpoint sequentially.
// Model files may remain in the browser's HTTP cache, but model sessions are not shared.
let activeModelId = "";
let activeGenerator: Promise<TextGenerator> | null = null;

async function loadGenerator(modelId: string, options: BrowserModelOptions): Promise<TextGenerator> {
  if (activeGenerator && activeModelId === modelId) return activeGenerator;

  // Drop the previous pipeline reference before loading the next checkpoint.
  // Actual native/WASM memory reclamation is controlled by the runtime/browser.
  activeGenerator = null;
  activeModelId = modelId;
  activeGenerator = (async () => {
    const { pipeline } = await import("@huggingface/transformers");
    const generator = await pipeline("text-generation", modelId, {
      device: options.device || "wasm",
      dtype: "q4",
      progress_callback: options.onProgress
    } as any);
    return generator as unknown as TextGenerator;
  })();

  try {
    return await activeGenerator;
  } catch (error) {
    activeGenerator = null;
    activeModelId = "";
    throw new Error(`Could not load this agent's own checkpoint (${modelId}): ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Every agent selects its own modelId from agents.ts. There is deliberately no
 * fallback to a shared model: a failed checkpoint fails that agent visibly.
 * Keep engine concurrency at 1 on phones to avoid simultaneous model sessions.
 */
export function createBrowserModelAdapter(options: BrowserModelOptions = {}): ModelAdapter {
  return {
    async generate({ agent, task, sharedContext, inbox, cycle, agentMemory }) {
      if (typeof window === "undefined") {
        throw new Error("Browser model adapter can only run in a browser.");
      }
      const modelId = agent.modelId;
      if (!modelId) throw new Error(`Agent ${agent.id} has no independent model checkpoint configured.`);
      const generator = await loadGenerator(modelId, options);
      const prompt = [
        `<|im_start|>system\nYou are ${agent.name}, an independent AI agent using checkpoint ${modelId}. Your specialist role is ${agent.role}. ${agent.instruction} Be truthful, identify uncertainty, and never invent test results. You have your own persistent-within-this-run memory; do not claim to be another agent.<|im_end|>`,
        `<|im_start|>user\nCycle: ${cycle}\n\nYour private agent memory:\n${agentMemory || "No saved memory yet."}\n\nTask:\n${task}\n\nShared peer context:\n${sharedContext || "None"}\n\nInbox:\n${inbox.map(m => `[${m.from} -> ${m.to}] ${m.topic}: ${m.body}`).join("\n\n") || "Empty"}\n\nRespond with concrete, testable work.<|im_end|>`,
        "<|im_start|>assistant\n"
      ].join("\n");
      const result = await generator(prompt, {
        max_new_tokens: 256,
        do_sample: false,
        return_full_text: false
      });
      const generatedValue = Array.isArray(result) ? result[0]?.generated_text : result?.generated_text;
      const generated = typeof generatedValue === "string" ? generatedValue :
        Array.isArray(generatedValue) ? generatedValue.map((part: any) => part?.text || "").join("") : "";
      if (typeof generated !== "string" || !generated.trim()) {
        throw new Error(`Agent ${agent.id} (${modelId}) returned no text.`);
      }
      return generated.trim();
    }
  };
}
