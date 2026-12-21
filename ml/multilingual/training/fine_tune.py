"""
SURAKSHA AI — Reproducible MuRIL + LoRA Fine-Tuning Pipeline

Usage (GPU recommended):
  pip install -r ml/multilingual/requirements.txt
  python ml/multilingual/training/fine_tune.py --config ml/multilingual/training/config.yaml

Design principles:
- Zero fake weights or fabricated logs.
- Preserves existing train/val/test split to prevent data leakage.
- Uses LoRA parameter-efficient fine-tuning with automatic CPU fallback.
- Evaluates overall and per-language metrics on the unseen test split.
"""
import argparse
import os
import yaml

from evaluate import evaluate_predictions


def load_config(path: str) -> dict:
    with open(path, "r", encoding="utf-8") as fh:
        return yaml.safe_load(fh)


def main():
    parser = argparse.ArgumentParser(description="Fine-tune SURAKSHA AI multilingual classifier")
    parser.add_argument("--config", default="ml/multilingual/training/config.yaml")
    parser.add_argument("--dry-run", action="store_true", help="Validate config and dataset paths only")
    parser.add_argument("--resume-from-checkpoint", default=None, help="Path to saved checkpoint to resume training")
    parser.add_argument("--max-steps", type=int, default=-1, help="Optional cap for quick CPU smoke tests")
    args = parser.parse_args()

    cfg = load_config(args.config)
    base_dir = os.path.dirname(os.path.abspath(args.config))

    for split_key in ("train_csv", "val_csv", "test_csv"):
        full = os.path.normpath(os.path.join(base_dir, cfg["dataset"][split_key]))
        if not os.path.exists(full):
            raise FileNotFoundError(f"Missing dataset split: {full}")
        print(f"[OK] Found {split_key}: {full}")

    if args.dry_run:
        print(f"[DRY RUN] Base model: {cfg['base_model']} ({cfg['license']})")
        print(f"[DRY RUN] LoRA r={cfg['lora']['r']} alpha={cfg['lora']['lora_alpha']}")
        print(f"[DRY RUN] Resume checkpoint: {args.resume_from_checkpoint or 'none'}")
        return

    import torch
    from datasets import load_dataset
    from peft import LoraConfig, TaskType, get_peft_model
    from transformers import (
        AutoModelForSequenceClassification,
        AutoTokenizer,
        EarlyStoppingCallback,
        Trainer,
        TrainingArguments,
    )

    device = "cuda" if torch.cuda.is_available() else "cpu"
    use_fp16 = bool(cfg["training"]["fp16"] and device == "cuda")
    if device == "cuda":
        gpu_name = torch.cuda.get_device_name(0)
        cuda_ver = torch.version.cuda
        print(f"[ENV] GPU detected: {gpu_name} (CUDA {cuda_ver}) fp16={use_fp16}")
    else:
        print("[ENV] No CUDA GPU detected — running in CPU fallback mode (use --max-steps for quick smoke tests).")
    print(f"[TRAIN] Device={device} base_model={cfg['base_model']}")

    data_files = {
        "train": os.path.normpath(os.path.join(base_dir, cfg["dataset"]["train_csv"])),
        "validation": os.path.normpath(os.path.join(base_dir, cfg["dataset"]["val_csv"])),
        "test": os.path.normpath(os.path.join(base_dir, cfg["dataset"]["test_csv"])),
    }
    raw_ds = load_dataset("csv", data_files=data_files)
    tokenizer = AutoTokenizer.from_pretrained(cfg["base_model"])

    def tokenize_fn(batch):
        return tokenizer(
            batch[cfg["dataset"]["text_column"]],
            truncation=True,
            padding="max_length",
            max_length=cfg["dataset"]["max_length"],
        )

    tokenized = raw_ds.map(tokenize_fn, batched=True)
    tokenized = tokenized.rename_column(cfg["dataset"]["label_column"], "labels")

    model = AutoModelForSequenceClassification.from_pretrained(
        cfg["base_model"],
        num_labels=cfg["num_labels"],
    )

    if cfg["lora"]["enabled"]:
        lora_cfg = LoraConfig(
            task_type=TaskType.SEQ_CLS,
            r=cfg["lora"]["r"],
            lora_alpha=cfg["lora"]["lora_alpha"],
            lora_dropout=cfg["lora"]["lora_dropout"],
            target_modules=cfg["lora"]["target_modules"],
        )
        model = get_peft_model(model, lora_cfg)
        model.print_trainable_parameters()

    output_dir = os.path.normpath(os.path.join(base_dir, cfg["training"]["output_dir"]))
    train_args = TrainingArguments(
        output_dir=output_dir,
        num_train_epochs=cfg["training"]["epochs"],
        per_device_train_batch_size=cfg["training"]["batch_size"],
        per_device_eval_batch_size=cfg["training"]["eval_batch_size"],
        learning_rate=cfg["training"]["learning_rate"],
        weight_decay=cfg["training"]["weight_decay"],
        warmup_ratio=cfg["training"]["warmup_ratio"],
        eval_strategy="epoch",
        save_strategy="epoch",
        save_total_limit=2,
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
        max_steps=args.max_steps,
        fp16=use_fp16,
        seed=cfg["training"]["seed"],
        report_to="none",
    )

    trainer = Trainer(
        model=model,
        args=train_args,
        train_dataset=tokenized["train"],
        eval_dataset=tokenized["validation"],
        callbacks=[EarlyStoppingCallback(early_stopping_patience=cfg["training"]["early_stopping_patience"])],
    )
    trainer.train(resume_from_checkpoint=args.resume_from_checkpoint)

    os.makedirs(output_dir, exist_ok=True)
    trainer.save_model(output_dir)
    tokenizer.save_pretrained(output_dir)

    preds = trainer.predict(tokenized["test"])
    probs = torch.softmax(torch.tensor(preds.predictions), dim=-1)[:, 1].tolist()
    y_true = list(preds.label_ids)
    langs = list(raw_ds["test"][cfg["dataset"]["language_column"]])
    metrics = evaluate_predictions(y_true, probs, langs, threshold=cfg["thresholds"]["scam_decision"])
    print("[EVAL]", metrics)


if __name__ == "__main__":
    main()
