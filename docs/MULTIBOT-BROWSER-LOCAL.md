# Browser-local MULTIBOT inference

MULTIBOT now has a browser-side adapter using Transformers.js and an ONNX-exported
small language model. The browser downloads the model files from Hugging Face on first
use; generation then runs on the user's device rather than a paid model API.

## Current adapter

- Code: `lib/multibot/browser-provider.ts`
- Library: `@huggingface/transformers`
- Default model: `onnx-community/Qwen2.5-0.5B-Instruct`
- Default execution: WASM CPU with 4-bit quantization (`q4`)
- Optional execution: WebGPU, where supported by browser and device
- No Gemini/OpenAI key is used by this adapter

Example client-side setup:

```ts
import { MultiBotEngine } from "@/lib/multibot/engine";
import { createBrowserModelAdapter } from "@/lib/multibot/browser-provider";

const engine = new MultiBotEngine({
  model: createBrowserModelAdapter({
    modelId: "onnx-community/Qwen2.5-0.5B-Instruct",
    device: "wasm"
  }),
  concurrency: 1,
  maxCyclesPerRun: 1,
  benchmark: async candidate => ({
    score: 0,
    baselineScore: 0,
    notes: "Benchmark not configured: do not promote this candidate."
  })
});
```

This is a provider module, not yet a connected MULTIBOT screen or a verified end-to-end
run. A real benchmark must replace the fail-closed example before candidate promotion.

## Android and performance warning

WASM is the compatibility fallback; WebGPU may accelerate inference but requires
browser and hardware support. The first model download can be large and needs internet.
After download, inference is local, but speed and memory use depend on the phone.
A 0.5B model is a lightweight starting point, not comparable to leading hosted models.
Twenty agents are twenty role prompts sharing one loaded model, not twenty separate
neural networks. Keep concurrency at 1 on phones to avoid memory pressure.

The user's exact Android browser/device compatibility has not been tested. If the
browser cannot load the model or runs out of memory, this adapter will not work on that
device; do not silently switch to a paid cloud API.

## References

- Transformers.js: https://huggingface.co/docs/transformers.js
- WebGPU guide: https://huggingface.co/docs/transformers.js/guides/webgpu
- Model: https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct
