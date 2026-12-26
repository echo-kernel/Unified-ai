# MULTIBOT: free-first model setup

MULTIBOT's browser-local implementation does not require a paid model API or provider key. It downloads public ONNX checkpoints from Hugging Face and runs inference on the user's device through Transformers.js.

## Independent model roster

The 20 assignments are defined in `lib/multibot/agents.ts`. Each agent has a unique model checkpoint ID and separate within-run memory. The application checks that all 20 checkpoint IDs are unique before starting. If an assigned checkpoint fails to load, the run reports the error; it does not substitute a shared model.

## Compute and data costs

- No per-request model API charge is required for browser-local inference.
- The phone supplies CPU/GPU, RAM, storage, battery and network.
- A full cycle may download up to 20 different model checkpoints. Total size varies by checkpoint and quantization and may be several gigabytes.
- Checkpoints are loaded sequentially to reduce simultaneous memory pressure, but the browser/runtime controls when native/WASM memory is reclaimed.
- Model files may remain in browser cache.
- Small checkpoints vary widely in capability; unique weights do not mean frontier-level intelligence.
- This is not unlimited free cloud compute. A remote host or paid inference service would introduce separate availability, quota, and cost constraints.

## Hosting limitation

The browser-local adapter runs on the device opening Unified-AI. A server-hosted provider is a separate deployment path. Never put provider secrets in browser code or expose an unauthenticated model server publicly.

## Honest limits

The current loop exchanges messages, creates a candidate design artifact and evaluates it with a small starter benchmark. It does not fine-tune model weights or guarantee a more capable AI. Device compatibility, all checkpoint downloads, memory reclamation, and performance still require end-to-end testing on the target phone.
