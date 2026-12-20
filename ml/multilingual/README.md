# SURAKSHA AI — Multilingual Cybersecurity ML Pipeline

This directory isolates SURAKSHA AI's next-stage `google/muril-base-cased` + LoRA fine-tuning pipeline from the React Native app and the protected on-device Android SMS/ONNX engine.

## Structure
- `training/config.yaml` — Base model (`google/muril-base-cased`), LoRA params, dataset paths, and decision thresholds.
- `training/fine_tune.py` — Reproducible Hugging Face + PEFT/LoRA training script with GPU/CPU fallback and `--dry-run` validation.
- `training/evaluate.py` — Accuracy, Precision, Recall, F1, FPR, FNR, Confusion Matrix, and per-language breakdowns.
- `inference/language_detector.py` — 14-mode Indian language & Hinglish detector.
- `inference/predictor.py` — ONNX model adapter returning explicit `model_unavailable` when exported weights are absent (safe fallback).
- `evaluation/test_multilingual.py` — Automated unit tests (no PyTorch required).
- `MODEL_CARD.md` — Verified metrics for the deployed ONNX model and honest status of MuRIL LoRA training.

## Run Unit Tests
```bash
python ml/multilingual/evaluation/test_multilingual.py
```

## Run Fine-Tuning (GPU Recommended)
```bash
python -m pip install -r ml/multilingual/requirements.txt
python ml/multilingual/training/fine_tune.py --config ml/multilingual/training/config.yaml
```
