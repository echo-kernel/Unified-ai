# MULTIBOT successor-model training worker

This folder is the first real-weight-training component of MULTIBOT. It fine-tunes a causal language model using LoRA adapters, evaluates the candidate on a held-out set, and promotes the adapter only when its score beats its parent. This is different from generating a design document or prompt.

## Current boundary

The worker is implemented as a separate Python process. It is **not yet connected to the 20-agent browser UI**, and no hosted GPU worker is configured in this repository. Therefore the current website does not yet autonomously create trained successor models. Do not describe it as deployed or operational until a GPU worker is provisioned, connected, and tested end to end.

## Requirements

- Python 3.10+
- A CUDA-capable GPU is strongly recommended. CPU training may be extremely slow.
- Disk space for the base model, datasets, trainer output, and adapter generations.
- Internet access on the worker to download the initial base model, unless it is already cached.

Install:

```bash
cd multibot-training
pip install -r requirements.txt
```

## Submit a training generation

Create a unique folder under `queue/` containing:

`train.jsonl`:
```json
{"prompt":"Explain why the sky appears blue.","response":"The sky appears blue mainly because..."}
```

`eval.jsonl` (keep these examples separate from training data):
```json
{"prompt":"What is 17 multiplied by 19?","expected":"323"}
```

Optional `config.json`:
```json
{"base_model":"Qwen/Qwen2.5-0.5B-Instruct","epochs":1,"min_gain":0.0}
```

Run one queued job:

```bash
python train.py --once
```

Run continuously without approving every generation:

```bash
python train.py --continuous --poll-seconds 30
```

The worker automatically checks the queue, trains candidates, evaluates them, retains accepted adapters, and continues watching. It does not need a separate approval for each training cycle. Stop the process to pause it.

## Important limitations

- The current evaluator uses exact substring matching. It is a smoke test only; it is not a reliable measure of general capability.
- A candidate may overfit. Use a larger, diverse, contamination-resistant benchmark and independent evaluator before claiming improvement.
- The worker currently fine-tunes one base model lineage using LoRA; it does not train a foundation model from scratch.
- It does not yet receive examples automatically from the 20 agents. The agent-to-training-data bridge and a hosted worker/API still need implementation.
- No GPU, persistent process, storage quota, or always-on free hosting is supplied by this repository.
- Generated adapters are not automatically deployed to production. Preserve rollback and inspect safety/regression results before using them.

A real successor generation means saved model weights/adapters plus reproducible evaluation artifacts—not just agent chat or a proposal.

## 20-agent parallel collaboration workflow

GitHub Actions workflow: `.github/workflows/multibot-parallel.yml`.

It runs:
1. 20 separate jobs concurrently; each loads its own assigned checkpoint and writes a contribution artifact.
2. A second 20-job parallel stage; every agent receives the other agents' contributions and writes a peer review.
3. One integration job; the integrator model produces a successor-AI research candidate from the peer reviews.

It can be started manually from the repository's **Actions → MULTIBOT - 20 Parallel AI Agents → Run workflow** page, or it is scheduled every six hours. The workflow also runs when its training files or workflow definition change.

**Honest status:** the workflow is an agent collaboration and research-plan pipeline. It does not train a new model generation. The separate `train.py` worker still needs a GPU host and a real training-data handoff. The workflow's 20 checkpoint downloads and compatibility have not yet been validated; individual jobs can fail if a model repo lacks a Transformers.js-compatible quantized ONNX export or exceeds runner resources. Inspect the Actions run and artifacts before treating a cycle as successful.
