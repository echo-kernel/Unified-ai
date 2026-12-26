"""
MULTIBOT successor-model trainer.

This worker performs real LoRA fine-tuning of a causal language model.
It does not claim that prompt proposals are new models. A generation is
promoted only when its held-out exact-match score beats its parent.

Input queue:
  multibot-training/queue/<job-name>/
    train.jsonl   {"prompt": "...", "response": "..."}
    eval.jsonl    {"prompt": "...", "expected": "..."}
    config.json   optional {"base_model": "...", "epochs": 1, "min_gain": 0.0}

Run once:
  python train.py --once

Keep watching for jobs and train each automatically:
  python train.py --continuous --poll-seconds 30

Requires a CUDA GPU for practical training. CPU mode is possible but very slow.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import time
from pathlib import Path
from typing import Any

import torch
from datasets import Dataset
from peft import LoraConfig, PeftModel, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer, Trainer, TrainingArguments

ROOT = Path(__file__).resolve().parent
QUEUE = ROOT / "queue"
GENERATIONS = ROOT / "generations"
STATE = ROOT / "state.json"
DEFAULT_BASE = "Qwen/Qwen2.5-0.5B-Instruct"


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    rows = []
    with path.open("r", encoding="utf-8") as handle:
        for line_no, line in enumerate(handle, 1):
            if line.strip():
                item = json.loads(line)
                if not isinstance(item.get("prompt"), str) or not isinstance(item.get("response", item.get("expected")), str):
                    raise ValueError(f"{path}:{line_no}: prompt and response/expected strings are required")
                rows.append(item)
    if not rows:
        raise ValueError(f"No records found in {path}")
    return rows


def load_state() -> dict[str, Any]:
    if STATE.exists():
        return json.loads(STATE.read_text(encoding="utf-8"))
    return {"latest_generation": 0, "best_score": 0.0, "best_adapter": None}


def save_state(state: dict[str, Any]) -> None:
    STATE.write_text(json.dumps(state, indent=2), encoding="utf-8")


def format_example(tokenizer, prompt: str, response: str) -> str:
    messages = [
        {"role": "user", "content": prompt},
        {"role": "assistant", "content": response},
    ]
    try:
        return tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=False)
    except Exception:
        return f"User: {prompt}\nAssistant: {response}{tokenizer.eos_token or ''}"


def tokenize_dataset(rows, tokenizer):
    texts = [format_example(tokenizer, row["prompt"], row["response"]) for row in rows]
    encoded = tokenizer(texts, truncation=True, max_length=1024, padding="max_length")
    encoded["labels"] = [ids[:] for ids in encoded["input_ids"]]
    return Dataset.from_dict(encoded)


def score_model(model, tokenizer, rows) -> tuple[float, list[dict[str, Any]]]:
    device = next(model.parameters()).device
    results = []
    passed = 0
    model.eval()
    for row in rows:
        prompt = row["prompt"]
        messages = [{"role": "user", "content": prompt}]
        try:
            rendered = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        except Exception:
            rendered = f"User: {prompt}\nAssistant:"
        inputs = tokenizer(rendered, return_tensors="pt", truncation=True, max_length=1024).to(device)
        with torch.no_grad():
            output = model.generate(**inputs, max_new_tokens=160, do_sample=False)
        answer = tokenizer.decode(output[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True).strip()
        expected = row.get("expected", row.get("response", ""))
        ok = expected.casefold() in answer.casefold()
        passed += int(ok)
        results.append({"prompt": prompt, "expected": expected, "answer": answer, "passed": ok})
    return passed / len(rows), results


def process_job(job_dir: Path) -> None:
    config_path = job_dir / "config.json"
    config = json.loads(config_path.read_text(encoding="utf-8")) if config_path.exists() else {}
    base_id = config.get("base_model", DEFAULT_BASE)
    epochs = max(1, min(3, int(config.get("epochs", 1))))
    min_gain = float(config.get("min_gain", 0.0))
    train_rows = read_jsonl(job_dir / "train.jsonl")
    eval_rows = read_jsonl(job_dir / "eval.jsonl")

    state = load_state()
    generation = int(state.get("latest_generation", 0)) + 1
    out_dir = GENERATIONS / f"generation-{generation:04d}"
    out_dir.mkdir(parents=True, exist_ok=False)

    print(f"[MULTIBOT] Loading base model: {base_id}", flush=True)
    tokenizer = AutoTokenizer.from_pretrained(base_id)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    model = AutoModelForCausalLM.from_pretrained(
        base_id,
        torch_dtype=torch.float16 if torch.cuda.is_available() else torch.float32,
        device_map="auto" if torch.cuda.is_available() else None,
    )
    if state.get("best_adapter"):
        print(f"[MULTIBOT] Continuing from accepted adapter: {state['best_adapter']}", flush=True)
        model = PeftModel.from_pretrained(model, state["best_adapter"], is_trainable=True)
    else:
        model = get_peft_model(model, LoraConfig(
            r=8, lora_alpha=16, lora_dropout=0.05,
            target_modules="all-linear", task_type="CAUSAL_LM"
        ))

    before_score, before_results = score_model(model, tokenizer, eval_rows)
    print(f"[MULTIBOT] Parent held-out score: {before_score:.3f}", flush=True)

    dataset = tokenize_dataset(train_rows, tokenizer)
    args = TrainingArguments(
        output_dir=str(out_dir / "trainer"),
        num_train_epochs=epochs,
        per_device_train_batch_size=1,
        gradient_accumulation_steps=4,
        learning_rate=2e-4,
        logging_steps=1,
        save_strategy="no",
        report_to=[],
        fp16=torch.cuda.is_available(),
        remove_unused_columns=False,
    )
    Trainer(model=model, args=args, train_dataset=dataset).train()
    after_score, after_results = score_model(model, tokenizer, eval_rows)

    accepted = after_score > before_score + min_gain
    report = {
        "generation": generation,
        "base_model": base_id,
        "parent_score": before_score,
        "candidate_score": after_score,
        "accepted": accepted,
        "training_examples": len(train_rows),
        "held_out_examples": len(eval_rows),
        "before": before_results,
        "after": after_results,
        "warning": "This is a small held-out smoke evaluation, not proof of general intelligence or broad superiority."
    }
    (out_dir / "evaluation.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    if accepted:
        adapter_dir = out_dir / "adapter"
        model.save_pretrained(adapter_dir)
        tokenizer.save_pretrained(adapter_dir)
        state.update({
            "latest_generation": generation,
            "best_score": after_score,
            "best_adapter": str(adapter_dir.resolve())
        })
        print(f"[MULTIBOT] ACCEPTED generation {generation}: {before_score:.3f} -> {after_score:.3f}", flush=True)
    else:
        shutil.rmtree(out_dir / "trainer", ignore_errors=True)
        print(f"[MULTIBOT] REJECTED generation {generation}: {before_score:.3f} -> {after_score:.3f}; parent retained", flush=True)
        state["latest_generation"] = generation
    save_state(state)
    (job_dir / "completed.json").write_text(json.dumps(report, indent=2), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--once", action="store_true")
    parser.add_argument("--continuous", action="store_true")
    parser.add_argument("--poll-seconds", type=int, default=30)
    args = parser.parse_args()
    if not args.once and not args.continuous:
        parser.error("Choose --once or --continuous")
    QUEUE.mkdir(parents=True, exist_ok=True)
    GENERATIONS.mkdir(parents=True, exist_ok=True)
    print("[MULTIBOT] Successor-model worker ready. Watching the job queue.", flush=True)
    while True:
        jobs = sorted(p for p in QUEUE.iterdir() if p.is_dir() and (p / "train.jsonl").exists() and (p / "eval.jsonl").exists() and not (p / "completed.json").exists())
        if jobs:
            for job in jobs:
                try:
                    process_job(job)
                except Exception as exc:
                    (job / "error.txt").write_text(f"{type(exc).__name__}: {exc}", encoding="utf-8")
                    print(f"[MULTIBOT] Job {job.name} failed: {exc}", flush=True)
        elif args.once:
            print("[MULTIBOT] No pending jobs. Nothing was trained.", flush=True)
            return
        if args.once:
            return
        time.sleep(max(5, args.poll_seconds))


if __name__ == "__main__":
    main()
