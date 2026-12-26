# MULTIBOT AI Lab

MULTIBOT is a 20-agent collaborative AI research prototype. Every agent has a distinct pretrained checkpoint ID, a separate within-run memory, and an independent message identity.

## Independent models

The checkpoint assignments are declared in `lib/multibot/agents.ts`. The application verifies that all 20 IDs are unique before starting. Transformers.js loads the assigned checkpoint for each agent; the adapter never silently substitutes a shared model if loading fails.

The roster currently uses small and medium public Transformers.js / ONNX checkpoints from Hugging Face. These are not equally capable, and some are base or older compact models. A unique checkpoint means distinct pretrained weights, not 20 newly trained frontier models. Checkpoint availability, quantization compatibility, and runtime compatibility still need an end-to-end test in this app.

## Collaboration and improvement loop

- Each agent has a separate model checkpoint and private memory for the current run.
- Agents exchange routed messages or broadcast to the team.
- The integrator combines contributions while preserving disagreements.
- A candidate is tested against fixed starter checks.
- Only a candidate scoring above the previous retained candidate is kept.
- Rejected candidates do not replace the best-known candidate.

The browser adapter loads one checkpoint at a time and the engine uses sequential execution by default. This reduces simultaneous memory pressure, but it does not guarantee immediate reclamation of all WASM/native memory. Browser-cached model files can accumulate. A full cycle may download 20 model checkpoints and use substantial storage, data, and time.

## What it does not do yet

- It does not train or fine-tune model weights.
- Agent memory is isolated per agent during a run; it is not yet durable across page reloads or separate runs.
- The candidate is a proposed design/policy artifact, not a newly trained neural network.
- The starter benchmark is not a comprehensive intelligence evaluation and cannot establish that MULTIBOT is more capable than leading AI systems.
- No background autonomous operation is provided; the page must remain open and the user controls the run.

## Safety, evidence and next steps

- Keep provider keys server-side if remote providers are added.
- Add a held-out benchmark suite, independent evaluator models, provenance records, and reproducible comparisons before making performance claims.
- Run generated code in an isolated sandbox with restricted network and filesystem access.
- Require human approval before deploying generated code, changing production settings, or spending money.
- Improvement is not guaranteed. Retain a candidate only after reproducible evaluation shows a real gain without unacceptable regressions.
