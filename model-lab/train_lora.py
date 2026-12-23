#!/usr/bin/env python3
"""Supervised LoRA fine-tuning starter for Smart Brain Core.

Input: JSONL chat records: {"messages":[{"role":"user","content":"..."},{"role":"assistant","content":"..."}]}
This script trains an adapter; it does not train a foundation model from scratch.
"""
from __future__ import annotations

import json
import os
from pathlib import Path

import torch
from datasets import Dataset
from peft import LoraConfig, TaskType, get_peft_model, prepare_model_for_kbit_training
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    BitsAndBytesConfig,
    DataCollatorForSeq2Seq,
    Trainer,
    TrainingArguments,
)

BASE_MODEL = os.getenv("BASE_MODEL", "Qwen/Qwen3-0.6B")
TRAIN_FILE = Path(os.getenv("TRAIN_FILE", "model-lab/data/train.jsonl"))
OUTPUT_DIR = Path(os.getenv("OUTPUT_DIR", "output/smart-brain-core"))
MAX_LENGTH = int(os.getenv("MAX_LENGTH", "2048"))
EPOCHS = float(os.getenv("EPOCHS", "3"))
BATCH_SIZE = int(os.getenv("BATCH_SIZE", "1"))
GRAD_ACCUM = int(os.getenv("GRAD_ACCUM", "8"))
LEARNING_RATE = float(os.getenv("LEARNING_RATE", "0.00015"))
USE_4BIT = os.getenv("USE_4BIT", "1") == "1"


def read_records(path: Path) -> list[dict]:
    if not path.exists():
        raise FileNotFoundError(f"Training file not found: {path}")
    rows: list[dict] = []
    for line_no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        row = json.loads(line)
        messages = row.get("messages")
        if not isinstance(messages, list) or len(messages) < 2:
            raise ValueError(f"{path}:{line_no}: expected a messages array")
        if messages[-1].get("role") != "assistant":
            raise ValueError(f"{path}:{line_no}: last message must be assistant")
        if not all(m.get("role") in {"system", "user", "assistant"} and isinstance(m.get("content"), str) for m in messages):
            raise ValueError(f"{path}:{line_no}: invalid chat message")
        rows.append({"messages": messages})
    if not rows:
        raise ValueError(f"No training examples found in {path}")
    return rows


def main() -> None:
    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU not detected. Run this training script on a GPU host, not on Galaxy A52 or a normal CPU Render web service.")
    tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL, trust_remote_code=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    quantization = None
    if USE_4BIT:
        quantization = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_compute_dtype=torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16,
            bnb_4bit_use_double_quant=True,
        )

    model = AutoModelForCausalLM.from_pretrained(
        BASE_MODEL,
        trust_remote_code=True,
        device_map="auto",
        torch_dtype=torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16,
        quantization_config=quantization,
    )
    if USE_4BIT:
        model = prepare_model_for_kbit_training(model)
    model.config.use_cache = False

    lora = LoraConfig(
        task_type=TaskType.CAUSAL_LM,
        r=16,
        lora_alpha=32,
        lora_dropout=0.05,
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        bias="none",
    )
    model = get_peft_model(model, lora)
    model.print_trainable_parameters()

    records = read_records(TRAIN_FILE)

    def encode(example: dict) -> dict:
        messages = example["messages"]
        prompt_text = tokenizer.apply_chat_template(messages[:-1], tokenize=False, add_generation_prompt=True)
        full_text = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=False)
        prompt_ids = tokenizer(prompt_text, add_special_tokens=False)["input_ids"]
        full = tokenizer(full_text, add_special_tokens=False, truncation=True, max_length=MAX_LENGTH)
        input_ids = full["input_ids"]
        labels = list(input_ids)
        prefix_len = min(len(prompt_ids), len(labels))
        labels[:prefix_len] = [-100] * prefix_len
        return {"input_ids": input_ids, "attention_mask": full["attention_mask"], "labels": labels}

    dataset = Dataset.from_list(records).map(encode, remove_columns=["messages"])
    collator = DataCollatorForSeq2Seq(tokenizer=tokenizer, model=model, padding=True, label_pad_token_id=-100)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    args = TrainingArguments(
        output_dir=str(OUTPUT_DIR),
        num_train_epochs=EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        gradient_accumulation_steps=GRAD_ACCUM,
        learning_rate=LEARNING_RATE,
        logging_steps=10,
        save_strategy="epoch",
        save_total_limit=2,
        optim="paged_adamw_8bit" if USE_4BIT else "adamw_torch",
        bf16=torch.cuda.is_bf16_supported(),
        fp16=not torch.cuda.is_bf16_supported(),
        gradient_checkpointing=True,
        report_to="none",
        remove_unused_columns=False,
    )
    trainer = Trainer(model=model, args=args, train_dataset=dataset, data_collator=collator)
    trainer.train()
    model.save_pretrained(OUTPUT_DIR / "adapter")
    tokenizer.save_pretrained(OUTPUT_DIR / "adapter")
    (OUTPUT_DIR / "run-info.json").write_text(json.dumps({
        "base_model": BASE_MODEL,
        "train_file": str(TRAIN_FILE),
        "examples": len(records),
        "epochs": EPOCHS,
        "max_length": MAX_LENGTH,
        "adapter": "LoRA",
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved Smart Brain Core adapter to: {OUTPUT_DIR / 'adapter'}")


if __name__ == "__main__":
    main()
