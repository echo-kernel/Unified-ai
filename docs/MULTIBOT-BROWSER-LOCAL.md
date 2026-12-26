# Browser-local MULTIBOT inference and improvement loop

MULTIBOT has a browser-side adapter using Transformers.js and an ONNX-exported small
language model. The browser downloads model files from Hugging Face on first use;
generation then runs on the user's device rather than a paid model API.

## Current adapter

- Code: `lib/multibot/browser-provider.ts`
- Library: `@huggingface/transformers`
- Default model: `onnx-community/Qwen2.5-0.5B-Instruct`
- Default execution: WASM CPU with 4-bit quantization (`q4`)
- No Gemini/OpenAI key is used by this adapter
- Twenty specialist role prompts share one loaded model sequentially

## MULTIBOT workspace

The `MULTIBOT` navigation item opens `src/components/MultiBotPanel.tsx`.
The workspace provides:
- A research goal and a bounded cycle budget (1, 2, 3, or 5 cycles).
- Twenty specialist contributions with explicit `TO: agent_id` or `TO: *`
  routing. Directed messages are delivered to the recipient's inbox; broadcasts
  are visible to every agent.
- An integrator proposal at the end of each cycle.
- A starter evaluation in `lib/multibot/benchmark.ts` that compares a candidate
  design against a baseline using three deterministic checks: arithmetic, admitting
  missing information, and refusing disclosure of private instructions.
- A candidate is accepted only when its score is strictly higher than the best
  previously accepted score. Accepted designs feed into the next cycle; rejected
  designs do not replace the best-known design.
- The full live message transcript shows sender, recipient, cycle and topic.

The evaluation is deliberately small. It is a deterministic rubric over three
fixed test prompts, not a comprehensive independent benchmark, and it does not
prove general intelligence or superiority over leading models. It evaluates the
candidate assistant *instructions/design* using the same underlying model; it does
not update neural-network weights or create a new foundation model.

## Runtime and continuity limits

The chain runs in the open browser page and stops at the selected cycle budget or
when the user requests a stop (the current cycle completes first). It is not an
always-on background service. A cycle makes twenty agent generations, one synthesis
generation and three candidate test generations; baseline testing adds three more
generations at startup. On a phone this can be slow and consume memory, battery and
data for the initial model download.

## Android and performance warning

WASM is the compatibility fallback; WebGPU may accelerate inference but requires
browser and hardware support. The first model download can be large and needs
internet. After download, inference is local, but speed and memory use depend on the
phone. A 0.5B model is a lightweight starting point, not comparable to leading hosted
models. Keep concurrency at 1 on phones to avoid memory pressure.

The user's exact Android browser/device compatibility has not been tested. If the
browser cannot load the model or runs out of memory, this adapter will not work on
that device; there is no silent paid cloud fallback.

## References

- Transformers.js: https://huggingface.co/docs/transformers.js
- WebGPU guide: https://huggingface.co/docs/transformers.js/guides/webgpu
- Model: https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct
