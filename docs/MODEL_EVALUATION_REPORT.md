# Suraksha AI — Offline Model Evaluation & Comparison Report

All metrics below were measured directly on the leak-free held-out test set [`ml/data/test.csv`](file:///d:/projects/suraksha%20ai%20app/ml/data/test.csv) (`1,191` samples, zero overlapping template fingerprints with `train.csv` or `val.csv`), using [`ml/scripts/train_and_export.py`](file:///d:/projects/suraksha%20ai%20app/ml/scripts/train_and_export.py) and recorded in [`models/suraksha_offline_v1/evaluation_metrics.json`](file:///d:/projects/suraksha%20ai%20app/models/suraksha_offline_v1/evaluation_metrics.json).

---

## 1. Architecture Comparison (Mobile Feasibility vs Accuracy)

| Model Architecture | Training Status | Size (MB) | Init Time (ms) | p50 / p95 Latency (ms) | Accuracy | Precision | Recall | F1-Score | ROC-AUC | FPR / FNR |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`SurakshaMiniTransformer` (FP32 ONNX)** (`2L-4H-96D`, 1.136M params, 10k WordPiece) | Trained locally on CPU & exported | 4.399 | 41.12 | 0.673 / 1.378 | 0.9706 | 0.9601 | 0.9578 | 0.9590 | 0.9969 | 2.23% / 4.22% |
| **`SurakshaMiniTransformer-INT8` (`model.quant.onnx`)** *(Primary Android ONNX Model)* | Quantized QInt8 (`onnxruntime`) | **1.192** | 46.50 | **0.637 / 1.214** | **0.9715** | **0.9602** | **0.9602** | **0.9602** | **0.9969** | **2.23% / 3.98%** |
| **`Word TF-IDF + LogisticRegression` (`model_tfidf.onnx`)** (`skl2onnx` ONNX) | Trained locally (`0.47s`) | 0.577 | 31.63 | 0.099 / 0.156 | 0.9320 | 0.9577 | 0.8478 | 0.8994 | 0.9827 | 2.09% / 15.22% |
| **`CharWB(3-4) TF-IDF + LogisticRegression`** *(Portable JS/Offline Ensemble Model)* | Trained locally & exported | **0.169** | — | — | **0.9882** | **0.9814** | **0.9859** | **0.9836** | **0.9982** | **1.05% / 1.41%** |
| **`google/muril-base-cased` (237M params)** | Colab T4 Notebook ready (`SurakshaAI_Offline_Multilingual_Training.ipynb`); **not fine-tuned on CPU host** | ~950 (FP32) / ~238 (INT8)* | N/A | N/A | N/A | N/A | N/A | N/A | N/A | Exceeds 150 MB Play Store base APK limit without dynamic delivery |

*\*Estimated MuRIL weight footprint (`~197k vocab × 768 hidden` embedding table + 12 layers); included in the Colab notebook for server/Play-Asset-Delivery builds.*

### Key Engineering Conclusions
1. **INT8 Dynamic Quantization Preserved Accuracy**: Compressing `model.onnx` (`4.399 MB`) -> `model.quant.onnx` (`1.192 MB`, **72.9% size reduction**) retained **0.9602 F1** (`TN=747, FP=17, FN=17, TP=410`) and lowered median inference latency to **0.637 ms** on laptop CPU.
2. **Why Word-Only TF-IDF ONNX (`0.8994 F1`) Was Rejected as Primary**: Word-level TF-IDF suffered heavy recall drops on inflected native Indic scripts (Hindi `0.5472` recall, Bengali `0.4706` recall, Gujarati `0.6410` recall).
3. **Why Both Transformer ONNX + Character N-gram Linear + SurakshaNLP Work Together**:
   - `SurakshaMiniTransformer-INT8` learns contextual attention across WordPiece tokens cleanly (`1.192 MB` Android APK asset).
   - `CharWB(3-4)` captures morphological sub-stems & Romanized spelling noise in `0.169 MB` (`0.9836 F1`).
   - `SurakshaNLP` Layer B provides deterministic explainability, manipulation tactics, entity extraction, anti-false-positive OTP/delivery guards, and Gujlish support.

---

## 2. Per-Language Held-Out Test Metrics (`SurakshaMiniTransformer-INT8`)

| Language | Test Samples | Scam / Ham | Accuracy | Precision | Recall | F1-Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Gujarati** | 83 | 39 / 44 | 1.0000 | 1.0000 | 1.0000 | 1.0000 |
| **Bengali** | 75 | 34 / 41 | 0.9867 | 0.9714 | 1.0000 | 0.9855 |
| **Hindi** | 111 | 53 / 58 | 0.9640 | 0.9455 | 0.9811 | 0.9630 |
| **Hinglish** | 225 | 147 / 78 | 0.9422 | 0.9589 | 0.9524 | 0.9556 |
| **English** | 654 | 125 / 529 | 0.9832 | 0.9831 | 0.9280 | 0.9547 |
| **Tamil-Romanized** | 16 | 9 / 7 | 0.9375 | 0.9000 | 1.0000 | 0.9474 |
| **Bengali-Romanized** | 12 | 8 / 4 | 0.9167 | 0.8889 | 1.0000 | 0.9412 |
| **Tamil (Native)** | 15 | 12 / 3 | 0.8000 | 0.8000 | 1.0000 | 0.8889 |
| **Gujlish** | 0 | 0 / 0 | — | — | — | **Not in public datasets** *(Layer B rules active)* |

> **Important Note**: Small test strata (`Tamil n=15`, `Tamil-Romanized n=16`, `Bengali-Romanized n=12`) have higher statistical variance; per-language generalization on real-world SMS/WhatsApp traffic relies on combining ML inference with Layer B heuristics and Layer C `UNCERTAIN` handling.
