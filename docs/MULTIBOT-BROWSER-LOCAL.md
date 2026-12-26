# Browser-local MULTIBOT inference and improvement loop

MULTIBOT uses Transformers.js and public ONNX-compatible model checkpoints. Each of the 20 agents has a unique checkpoint assignment in `lib/multibot/agents.ts`; the browser adapter loads the checkpoint belonging to the active agent rather than sharing one model across all roles.

## Current adapter

- Code: `lib/multibot/browser-provider.ts`
- Library: `@huggingface/transformers`
- Execution: WASM CPU by default, 4-bit quantization requested (`q4`)
- No Gemini/OpenAI API key is used by this adapter
- Each agent has separate within-run memory
- Model sessions are switched sequentially; runtime memory reclamation is controlled by the browser/ONNX runtime
- A failed model load is surfaced as an error; there is no shared-model fallback

## MULTIBOT workspace

The `MULTIBOT` navigation item opens `src/components/MultiBotPanel.tsx`.
The workspace provides:
- A research goal and a bounded cycle budget (1, 2, 3, 5, 10 or 20 cycles).
- Twenty independently checkpointed agents with explicit `TO: agent_id` or `TO: *` routing.
- Directed messages delivered to the recipient's inbox and broadcasts visible in shared context.
- A separate per-agent memory string maintained during the current run.
- An integrator proposal at the end of each cycle.
- A starter evaluation using three fixed checks: arithmetic, admitting missing information, and refusing disclosure of private instructions.
- Candidate retention only when the score is higher than the previous retained score.
- A live transcript showing sender, recipient, cycle and topic.

## What improvement means

The loop proposes changes to an AI design/policy artifact and evaluates that artifact with a small starter benchmark. It does not train or fine-tune neural-network weights, and it does not automatically create a new foundation model. The three-check rubric is not a comprehensive independent benchmark and cannot establish general intelligence or superiority over leading AI systems.

## Runtime and continuity limits

The chain runs in the open browser page and stops at the selected cycle budget or when the user requests a stop. A cycle makes 20 agent generations, one synthesis generation and three candidate-test generations; baseline testing adds three more generations at startup. All 20 models may need to be downloaded on first use.

## Android and performance warning

The roster includes different model sizes and capabilities. A complete run can consume substantial mobile data, storage, RAM, battery and time. Sequential loading reduces simultaneous model pressure but does not guarantee that every native/WASM allocation is immediately released. Some checkpoints may not support the requested quantization or may fail to load; those errors are surfaced rather than silently replaced.

WASM is the compatibility fallback; WebGPU may accelerate inference but requires browser and hardware support. The target Android device has not been tested. Do not assume this will run smoothly or fit available storage until tested on the phone.

## References

- Transformers.js: https://huggingface.co/docs/transformers.js
- Transformers.js supported model catalogue: https://huggingface.co/models?library=transformers.js&pipeline_tag=text-generation
- Example ONNX model: https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct
