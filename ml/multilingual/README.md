# SURAKSHA AI — Multilingual Cybersecurity Model (`ml/multilingual`)

Independent training and evaluation pipeline for `google/muril-base-cased` (Apache-2.0) with LoRA fine-tuning. Kept completely decoupled from the Node.js production backend and React Native app.

## Python & Hardware Compatibility
- **Required Python:** Python **3.11 or 3.12** (PyTorch/CUDA wheels are **not** available on Python 3.14).
- **Local machine status:** Python `3.14.7`, CPU-only (no `torch` or CUDA).
- **On-device protection:** Remains 100% independent using the verified `SurakshaMiniTransformer-INT8-Quantized` (`1.19 MB`, F1 `0.9602`).

## 1. Local Isolated Virtual Environment (Python 3.11 / 3.12)
```bash
# Windows
py -3.11 -m venv ml/multilingual/.venv
ml\multilingual\.venv\Scripts\activate

# Install pinned CUDA 12.1 PyTorch (or replace cu121 with cpu for smoke tests)
pip install torch==2.4.1 --index-url https://download.pytorch.org/whl/cu121
pip install -r ml/multilingual/requirements.txt
```

## 2. Reproducible Commands
```bash
# Unit tests (stdlib only, works on any Python 3.10+)
python ml/multilingual/evaluation/test_multilingual.py

# Validate config & dataset splits without downloading weights
python ml/multilingual/training/fine_tune.py --config ml/multilingual/training/config.yaml --dry-run

# Quick CPU smoke test (caps training steps)
python ml/multilingual/training/fine_tune.py --config ml/multilingual/training/config.yaml --max-steps 5

# Full GPU training (saves checkpoints each epoch, keeps best 2)
python ml/multilingual/training/fine_tune.py --config ml/multilingual/training/config.yaml

# Resume from a saved checkpoint
python ml/multilingual/training/fine_tune.py --config ml/multilingual/training/config.yaml --resume-from-checkpoint ml/multilingual/models/fine_tuned/checkpoint-<step>
```

## 3. External Free GPU Option (Recommended)
If local hardware has no CUDA GPU, run the exact commands above on **Google Colab (T4 GPU)** or **Kaggle Notebooks (T4/P100 GPU)** with Python 3.10–3.12:
1. Clone `stalwart-coder/surakshaAi-App`.
2. Run `pip install -r ml/multilingual/requirements.txt`.
3. Execute `fine_tune.py` and export the resulting metrics/weights to `ml/multilingual/models/exported/`.
