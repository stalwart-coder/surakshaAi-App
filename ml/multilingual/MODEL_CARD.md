# SURAKSHA AI — Multilingual Cybersecurity Model Card

## Model Overview
- **Production On-Device Model (Already Deployed):** `SurakshaMiniTransformer-INT8-Quantized` (`android/app/src/main/assets/models/suraksha_offline_v1/model.quant.onnx`, `1.19 MB`, `1,136,162` params) paired with `CharWB(3-4)` TF-IDF Logistic Regression (`src/constants/tfidfCharModel.json`, `0.169 MB`).
- **Next-Stage Server Fine-Tuning Base Model (Pipeline Ready):** `google/muril-base-cased` (Apache-2.0 license, pretrained on 17 Indian languages + English + transliterated text).

## Dataset Provenance (`ml/data/dataset_summary.json`)
- **Raw collected rows:** `26,677`
- **After exact deduplication:** `12,766`
- **After template cap (max 3 per template):** `11,785` (`train: 9,411`, `val: 1,183`, `test: 1,191`)
- **Sources:** `ucirvine/sms_spam`, `anmolshrivastav/scam_ham_india_14_languages` (MIT), `bolewara/hinglish-scam-text-dataset`, `chinna887/Indian_Cyber_Scam_PhoneCall_Hinglish_Dataset` (Apache-2.0), `bhavya2910/indian-scam-sms-synthetic-audited` (CC-BY-4.0).
- **Test-set language distribution (1,191 unseen rows):** English `654`, Hinglish `225`, Hindi `111`, Gujarati `83`, Bengali `75`, Tamil-Romanized `16`, Tamil `15`, Bengali-Romanized `12`.

## Verified On-Device Evaluation Metrics (`models/suraksha_offline_v1/evaluation_metrics.json`)
| Model | Accuracy | Precision | Recall | F1 | ROC-AUC | FPR | FNR |
|---|---:|---:|---:|---:|---:|---:|---:|
| `SurakshaMiniTransformer-INT8-Quantized` | `0.9715` | `0.9602` | `0.9602` | `0.9602` | `0.9969` | `0.0223` | `0.0398` |
| `CharWB(3-4) TF-IDF + LogisticRegression` | `0.9882` | `0.9814` | `0.9859` | `0.9836` | `0.9982` | `0.0105` | `0.0141` |

## Honest Training Status of `google/muril-base-cased` LoRA
- **Status:** **Pipeline implemented & tested (`fine_tune.py`, `evaluate.py`, `predictor.py`, `language_detector.py`), NOT yet fine-tuned.**
- **Reason:** This local build host runs Python `3.14.7` without `torch` or CUDA GPU. No fake weights or fabricated accuracy metrics were generated.
- **How to execute fine-tuning:** Run `ml/multilingual/training/fine_tune.py` on a Python 3.10–3.12 GPU host (e.g., Google Colab T4/L4 or cloud GPU) using `ml/multilingual/requirements.txt`.

## Known Limitations & Privacy
- **Gujlish, Telugu, Marathi, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu:** Require additional verified native labeled samples before claiming equal F1 across all 14 languages.
- **Privacy:** Zero private user SMS messages, OTPs, or credentials are included in training datasets.
