"use client";

import type { AgentDefinition } from "./agents";
import type { ModelAdapter } from "./engine";

export type BrowserModelOptions = {
  modelId?: string;
  /** WASM works on more devices; WebGPU can be faster but needs browser/GPU support. */
  device?: "wasm" | "webgpu";
  onProgress?: (progress: { status?: string; progress?: number; file?: string }) => void;
};

type TextGenerator = (prompt: string, options?: Record<string, unknown>) => Promise<any>;

let cachedKey = "";
let cachedGenerator: Promise<TextGenerator> | null = null;

async function loadGenerator(options: BrowserModelOptions): Promise<TextGenerator> {
  const modelId = options.modelId || "onnx-community/Qwen2.5-0.5B-Instruct";
  const device = options.device || "wasm";
  const key = modelId + "|" + device;
  if (cachedGenerator && cachedKey === key) return cachedGenerator;

  cachedKey = key;
  cachedGenerator = (async () => {
    const { pipeline } = await import("@huggingface/transformers");
    const generator = await pipeline("text-generation", modelId, {
      device,
      dtype: "q4",
      progress_callback: options.onProgress
    } as any);
    return generator as unknown as TextGenerator;
  })();

  try {
    return await cachedGenerator;
  } catch (error) {
    cachedGenerator = null;
    cachedKey = "";
    throw error;
  }
}

/**
 * Browser-local adapter. Model files are downloaded from Hugging Face on first use
 * and cached by the browser where supported. Inference runs on the user's device.
 *
 * Use concurrency: 1 with MultiBotEngine so 20 specialist roles share one loaded
 * model sequentially instead of attempting 20 simultaneous copies.
 */
export function createBrowserModelAdapter(options: BrowserModelOptions = {}): ModelAdapter {
  return {
    async generate({ agent, task, sharedContext, inbox, cycle }) {
      if (typeof window === "undefined") {
        throw new Error("Browser model adapter can only run in a browser.");
      }
      const generator = await loadGenerator(options);
      const prompt = [
        `<|im_start|>system\nYou are ${agent.name}, specialist in ${agent.role}. ${agent.instruction} Be truthful, identify uncertainty, and never invent test results.<|im_end|>`,
        `<|im_start|>user\nCycle: ${cycle}\n\nTask:\n${task}\n\nShared peer context:\n${sharedContext || "None"}\n\nInbox:\n${inbox.map(m => `[${m.from} -> ${m.to}] ${m.topic}: ${m.body}`).join("\n\n") || "Empty"}\n\nRespond with concrete, testable work.<|im_end|>`,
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
        throw new Error("The local browser model returned no text.");
      }
      return generated.trim();
    }
  };
}
