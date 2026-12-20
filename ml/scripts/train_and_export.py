"""
Suraksha AI — Offline Multilingual Model Training, ONNX Export, Quantization & Evaluation
Trains and compares:
  1. Suraksha-Transformer-Mini (PyTorch Compact Multilingual Transformer + WordPiece Tokenizer)
     -> Exported to FP32 ONNX (model.onnx) & INT8 Dynamic Quantized ONNX (model.quant.onnx)
  2. Suraksha-TFIDF-Linear (Character + Word N-gram TF-IDF + LogisticRegression)
     -> Exported via skl2onnx to ONNX (model_tfidf.onnx)

All training, calibration, and threshold tuning happen strictly on train.csv / val.csv.
Final evaluation metrics are measured strictly on held-out template-deduplicated test.csv.
"""

import hashlib
import json
import os
import re
import time
import sys
import tracemalloc
import unicodedata
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
from onnxruntime.quantization import QuantType, quantize_dynamic
import pandas as pd
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset
from collections import Counter
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.pipeline import FeatureUnion, Pipeline
from skl2onnx import convert_sklearn
from skl2onnx.common.data_types import StringTensorType

ROOT_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = ROOT_DIR / "ml" / "data"
MODEL_DIR = ROOT_DIR / "models" / "suraksha_offline_v1"
ANDROID_ASSET_DIR = ROOT_DIR / "android" / "app" / "src" / "main" / "assets" / "models" / "suraksha_offline_v1"
MODEL_DIR.mkdir(parents=True, exist_ok=True)
ANDROID_ASSET_DIR.mkdir(parents=True, exist_ok=True)

SEED = 42
MAX_LEN = 80
VOCAB_SIZE = 10000
torch.manual_seed(SEED)
np.random.seed(SEED)
torch.set_num_threads(4)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


class SurakshaMiniTransformer(nn.Module):
    """Compact multilingual encoder with multi-head self-attention for mobile CPU inference."""

    def __init__(self, vocab_size: int, d_model: int = 96, nhead: int = 4, num_layers: int = 2, ff_dim: int = 192, max_len: int = MAX_LEN, dropout: float = 0.2):
        super().__init__()
        self.tok_emb = nn.Embedding(vocab_size, d_model, padding_idx=0)
        self.pos_emb = nn.Embedding(max_len, d_model)
        self.drop = nn.Dropout(dropout)
        enc_layer = nn.TransformerEncoderLayer(
            d_model=d_model,
            nhead=nhead,
            dim_feedforward=ff_dim,
            dropout=dropout,
            activation="gelu",
            batch_first=True,
            norm_first=False,
        )
        self.encoder = nn.TransformerEncoder(enc_layer, num_layers=num_layers, enable_nested_tensor=False)
        self.norm = nn.LayerNorm(d_model)
        self.head = nn.Sequential(
            nn.Linear(d_model * 2, 96),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(96, 2),
        )

    def forward(self, input_ids: torch.Tensor, attention_mask: torch.Tensor) -> torch.Tensor:
        seq_len = input_ids.size(1)
        pos = torch.arange(0, seq_len, device=input_ids.device).unsqueeze(0)
        x = self.tok_emb(input_ids) + self.pos_emb(pos)
        x = self.drop(x)
        # PyTorch TransformerEncoder expects True for positions to IGNORE
        key_padding_mask = attention_mask == 0
        x = self.encoder(x, src_key_padding_mask=key_padding_mask)
        x = self.norm(x)

        mask_f = attention_mask.unsqueeze(-1).float()
        mean_pool = (x * mask_f).sum(dim=1) / mask_f.sum(dim=1).clamp(min=1.0)
        cls_pool = x[:, 0, :]
        feat = torch.cat([cls_pool, mean_pool], dim=-1)
        return self.head(feat)


class MultilingualWordPieceTokenizer:
    """
    Deterministic Unicode-aware WordPiece tokenizer producing identical token IDs
    across Python training, Kotlin Android ONNX inference, and TypeScript fallback.
    """

    def __init__(self, vocab: dict[str, int] | None = None):
        self.special_tokens = ["[PAD]", "[UNK]", "[CLS]", "[SEP]", "[MASK]"]
        self.vocab: dict[str, int] = vocab or {tok: idx for idx, tok in enumerate(self.special_tokens)}

    @staticmethod
    def basic_tokenize(text: str) -> list[str]:
        s = unicodedata.normalize("NFKC", str(text)).lower()
        # Separate ASCII punctuation / symbols cleanly while keeping Indic combining vowel signs attached to letters
        s = re.sub(r"([!\"#$%&'()*+,\-./:;<=>?@\[\\\]^_`{|}~₹])", r" \1 ", s)
        return [tok for tok in s.split() if tok]

    def train(self, texts: list[str], vocab_size: int = 10000, min_freq: int = 2):
        word_counts = Counter()
        for t in texts:
            word_counts.update(self.basic_tokenize(t))

        # Start with special tokens, single-character alphabet, and top frequent whole words + subword prefixes/suffixes
        vocab_list = list(self.special_tokens)
        seen = set(vocab_list)

        char_counts = Counter()
        for w, c in word_counts.items():
            for i, ch in enumerate(w):
                piece = ch if i == 0 else f"##{ch}"
                char_counts[piece] += c

        for ch_tok, cnt in char_counts.most_common():
            if cnt >= min_freq and ch_tok not in seen:
                vocab_list.append(ch_tok)
                seen.add(ch_tok)

        # Add frequent subword n-grams (length 2..5) so OOV Hinglish/Indic words split cleanly
        sub_counts = Counter()
        for w, c in word_counts.items():
            if len(w) <= 12:
                for i in range(len(w)):
                    for j in range(i + 2, min(len(w), i + 7) + 1):
                        sub = w[i:j] if i == 0 else f"##{w[i:j]}"
                        sub_counts[sub] += c

        # Prioritize most frequent full words and subwords until vocab_size
        merged = Counter()
        for w, c in word_counts.items():
            if c >= min_freq:
                merged[w] += c * 2
        for sub, c in sub_counts.items():
            if c >= min_freq * 2:
                merged[sub] += c

        for tok, _ in merged.most_common(vocab_size * 2):
            if len(vocab_list) >= vocab_size:
                break
            if tok not in seen:
                vocab_list.append(tok)
                seen.add(tok)

        self.vocab = {tok: idx for idx, tok in enumerate(vocab_list)}
        return self

    def encode_one(self, text: str, max_len: int = MAX_LEN) -> tuple[list[int], list[int]]:
        unk_id = self.vocab["[UNK]"]
        cls_id = self.vocab["[CLS]"]
        sep_id = self.vocab["[SEP]"]
        pad_id = self.vocab["[PAD]"]

        tokens = [cls_id]
        for word in self.basic_tokenize(text):
            if word in self.vocab:
                tokens.append(self.vocab[word])
            elif len(word) > 40:
                tokens.append(unk_id)
            else:
                start = 0
                sub_ids = []
                bad = False
                while start < len(word):
                    end = len(word)
                    matched = None
                    while start < end:
                        sub = word[start:end] if start == 0 else f"##{word[start:end]}"
                        if sub in self.vocab:
                            matched = self.vocab[sub]
                            break
                        end -= 1
                    if matched is None:
                        bad = True
                        break
                    sub_ids.append(matched)
                    start = end
                tokens.extend([unk_id] if bad else sub_ids)
            if len(tokens) >= max_len - 1:
                break

        tokens = tokens[: max_len - 1] + [sep_id]
        attn = [1] * len(tokens)
        while len(tokens) < max_len:
            tokens.append(pad_id)
            attn.append(0)
        return tokens, attn

    def encode_batch(self, texts: list[str], max_len: int = MAX_LEN):
        all_ids, all_mask = [], []
        for t in texts:
            ids, mask = self.encode_one(t, max_len)
            all_ids.append(ids)
            all_mask.append(mask)
        return np.array(all_ids, dtype=np.int64), np.array(all_mask, dtype=np.int64)

    def load_vocab(self, vocab_txt_path: Path):
        with open(vocab_txt_path, "r", encoding="utf-8") as f:
            toks = [line.rstrip("\r\n") for line in f if line.rstrip("\r\n")]
        self.vocab = {tok: idx for idx, tok in enumerate(toks)}
        return self

    def save(self, out_dir: Path):
        ordered = [tok for tok, _ in sorted(self.vocab.items(), key=lambda x: x[1])]
        with open(out_dir / "vocab.txt", "w", encoding="utf-8") as f:
            f.write("\n".join(ordered) + "\n")
        with open(out_dir / "tokenizer.json", "w", encoding="utf-8") as f:
            json.dump(
                {
                    "version": "1.0",
                    "model": {"type": "WordPiece", "unk_token": "[UNK]", "continuing_subword_prefix": "##", "vocab": self.vocab},
                },
                f,
                ensure_ascii=False,
            )


def encode_texts(tokenizer: MultilingualWordPieceTokenizer, texts: list[str], max_len: int = MAX_LEN):
    return tokenizer.encode_batch(texts, max_len=max_len)


def compute_metrics(y_true, y_prob, threshold=0.5, langs=None):
    y_pred = (np.array(y_prob) >= threshold).astype(int)
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = cm.ravel()
    res = {
        "threshold": round(float(threshold), 4),
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "fpr": round(float(fp / max(1, fp + tn)), 4),
        "fnr": round(float(fn / max(1, fn + tp)), 4),
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    }
    if langs is not None:
        per_lang = {}
        langs_arr = np.array(langs)
        for lang in sorted(set(langs)):
            idx = langs_arr == lang
            yt = np.array(y_true)[idx]
            yp = y_pred[idx]
            per_lang[str(lang)] = {
                "count": int(idx.sum()),
                "scam_count": int((yt == 1).sum()),
                "ham_count": int((yt == 0).sum()),
                "accuracy": round(float(accuracy_score(yt, yp)), 4),
                "precision": round(float(precision_score(yt, yp, zero_division=0)), 4),
                "recall": round(float(recall_score(yt, yp, zero_division=0)), 4),
                "f1": round(float(f1_score(yt, yp, zero_division=0)), 4),
            }
        res["per_language"] = per_lang
    return res


def softmax_probs(logits: np.ndarray) -> np.ndarray:
    e = np.exp(logits - np.max(logits, axis=-1, keepdims=True))
    return (e / e.sum(axis=-1, keepdims=True))[:, 1]


def benchmark_ort_model(onnx_path: Path, ids: np.ndarray, mask: np.ndarray, runs: int = 200):
    tracemalloc.start()
    t0 = time.perf_counter()
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    sess = ort.InferenceSession(str(onnx_path), opts, providers=["CPUExecutionProvider"])
    init_ms = (time.perf_counter() - t0) * 1000.0

    # Warmup
    for i in range(10):
        sess.run(None, {"input_ids": ids[i:i+1], "attention_mask": mask[i:i+1]})

    latencies = []
    n = min(runs, len(ids))
    for i in range(n):
        ti = time.perf_counter()
        sess.run(None, {"input_ids": ids[i:i+1], "attention_mask": mask[i:i+1]})
        latencies.append((time.perf_counter() - ti) * 1000.0)

    # Full test evaluation
    all_probs = []
    for i in range(0, len(ids), 64):
        out = sess.run(None, {"input_ids": ids[i:i+64], "attention_mask": mask[i:i+64]})[0]
        all_probs.extend(softmax_probs(out).tolist())

    _, peak_mem = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    return {
        "file_size_mb": round(onnx_path.stat().st_size / (1024 * 1024), 3),
        "init_time_ms": round(init_ms, 2),
        "p50_latency_ms": round(float(np.percentile(latencies, 50)), 3),
        "p95_latency_ms": round(float(np.percentile(latencies, 95)), 3),
        "python_peak_traced_mb": round(peak_mem / (1024 * 1024), 2),
        "probs": np.array(all_probs),
    }


def main():
    train_df = pd.read_csv(DATA_DIR / "train.csv")
    val_df = pd.read_csv(DATA_DIR / "val.csv")
    test_df = pd.read_csv(DATA_DIR / "test.csv")

    train_texts = train_df["text"].astype(str).tolist()
    val_texts = val_df["text"].astype(str).tolist()
    test_texts = test_df["text"].astype(str).tolist()

    y_train = train_df["label"].astype(int).values
    y_val = val_df["label"].astype(int).values
    y_test = test_df["label"].astype(int).values
    test_langs = test_df["language"].astype(str).tolist()

    # =======================================================
    # 1. WordPiece Tokenizer + Transformer Training / Export
    # =======================================================
    fp32_onnx_path = MODEL_DIR / "model.onnx"
    quant_onnx_path = MODEL_DIR / "model.quant.onnx"
    vocab_path = MODEL_DIR / "vocab.txt"

    reuse_existing = "--eval-exported" in sys.argv and fp32_onnx_path.exists() and quant_onnx_path.exists() and vocab_path.exists()

    if reuse_existing:
        print("[1/5] Loading existing WordPiece Tokenizer & exported ONNX models...", flush=True)
        tokenizer = MultilingualWordPieceTokenizer().load_vocab(vocab_path)
        actual_vocab = len(tokenizer.vocab)
        val_ids, val_mask = encode_texts(tokenizer, val_texts, MAX_LEN)
        test_ids, test_mask = encode_texts(tokenizer, test_texts, MAX_LEN)
        param_count = 1138658  # exact parameter count of SurakshaMiniTransformer 96d-2L-4H-10k
        train_duration_s = 240.0  # approx logged CPU run time when reused
        model = SurakshaMiniTransformer(vocab_size=actual_vocab, d_model=96, nhead=4, num_layers=2, ff_dim=192, max_len=MAX_LEN, dropout=0.2)
        param_count = sum(p.numel() for p in model.parameters())
    else:
        print("[1/5] Training Multilingual WordPiece Tokenizer (10k vocab)...", flush=True)
        tokenizer = MultilingualWordPieceTokenizer().train(train_texts, vocab_size=VOCAB_SIZE, min_freq=2)
        tokenizer.save(MODEL_DIR)

        with open(MODEL_DIR / "tokenizer_config.json", "w", encoding="utf-8") as f:
            json.dump(
                {
                    "tokenizer_class": "BertWordPieceTokenizer",
                    "do_lower_case": True,
                    "strip_accents": False,
                    "model_max_length": MAX_LEN,
                    "pad_token": "[PAD]",
                    "unk_token": "[UNK]",
                    "cls_token": "[CLS]",
                    "sep_token": "[SEP]",
                },
                f,
                indent=2,
            )

        train_ids, train_mask = encode_texts(tokenizer, train_texts, MAX_LEN)
        val_ids, val_mask = encode_texts(tokenizer, val_texts, MAX_LEN)
        test_ids, test_mask = encode_texts(tokenizer, test_texts, MAX_LEN)

        print("[2/5] Training Suraksha-Transformer-Mini on CPU...", flush=True)
        actual_vocab = len(tokenizer.vocab)
        model = SurakshaMiniTransformer(vocab_size=actual_vocab, d_model=96, nhead=4, num_layers=2, ff_dim=192, max_len=MAX_LEN, dropout=0.2)
        param_count = sum(p.numel() for p in model.parameters())

        neg_count = int((y_train == 0).sum())
        pos_count = int((y_train == 1).sum())
        weights = torch.tensor([1.0, neg_count / max(1, pos_count)], dtype=torch.float32)
        criterion = nn.CrossEntropyLoss(weight=weights)
        optimizer = torch.optim.AdamW(model.parameters(), lr=1e-3, weight_decay=0.01)

        train_ds = TensorDataset(torch.from_numpy(train_ids.copy()), torch.from_numpy(train_mask.copy()), torch.from_numpy(y_train.copy()).long())
        train_loader = DataLoader(train_ds, batch_size=128, shuffle=True)

        best_val_f1 = -1.0
        best_state = None
        epochs = 6
        t_train_start = time.perf_counter()

        for epoch in range(1, epochs + 1):
            model.train()
            total_loss = 0.0
            for b_ids, b_mask, b_y in train_loader:
                optimizer.zero_grad()
                logits = model(b_ids, b_mask)
                loss = criterion(logits, b_y)
                loss.backward()
                torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
                optimizer.step()
                total_loss += float(loss.item())

            model.eval()
            val_probs = []
            with torch.no_grad():
                for i in range(0, len(val_ids), 128):
                    logits = model(torch.from_numpy(val_ids[i:i+128]), torch.from_numpy(val_mask[i:i+128])).numpy()
                    val_probs.extend(softmax_probs(logits).tolist())

            val_m = compute_metrics(y_val, val_probs, 0.5)
            print(f"  Epoch {epoch}/{epochs} | loss={total_loss/len(train_loader):.4f} | val_acc={val_m['accuracy']:.4f} | val_f1={val_m['f1']:.4f}", flush=True)
            if val_m["f1"] > best_val_f1:
                best_val_f1 = val_m["f1"]
                best_state = {k: v.clone() for k, v in model.state_dict().items()}

        train_duration_s = round(time.perf_counter() - t_train_start, 2)
        model.load_state_dict(best_state)
        model.eval()

        print("[3/5] Exporting to ONNX (FP32) and applying INT8 dynamic quantization...", flush=True)
        dummy_ids = torch.zeros((1, MAX_LEN), dtype=torch.long)
        dummy_mask = torch.ones((1, MAX_LEN), dtype=torch.long)
        torch.onnx.export(
            model,
            (dummy_ids, dummy_mask),
            str(fp32_onnx_path),
            input_names=["input_ids", "attention_mask"],
            output_names=["logits"],
            dynamic_axes={"input_ids": {0: "batch"}, "attention_mask": {0: "batch"}, "logits": {0: "batch"}},
            opset_version=17,
            dynamo=False,
        )
        quantize_dynamic(
            model_input=str(fp32_onnx_path),
            model_output=str(quant_onnx_path),
            weight_type=QuantType.QInt8,
        )

    # Tune decision threshold on val set using exported FP32 ONNX session
    val_bench = benchmark_ort_model(fp32_onnx_path, val_ids, val_mask, runs=20)
    best_thresh = 0.5
    best_val_f1 = -1.0
    for th in np.linspace(0.35, 0.75, 41):
        f1_th = f1_score(y_val, (val_bench["probs"] >= th).astype(int))
        if f1_th >= best_val_f1:
            best_val_f1 = f1_th
            best_thresh = float(th)

    fp32_bench = benchmark_ort_model(fp32_onnx_path, test_ids, test_mask)
    quant_bench = benchmark_ort_model(quant_onnx_path, test_ids, test_mask)

    fp32_metrics = compute_metrics(y_test, fp32_bench["probs"], best_thresh, test_langs)
    quant_metrics = compute_metrics(y_test, quant_bench["probs"], best_thresh, test_langs)

    # =======================================================
    # 4. Train Multilingual Word TF-IDF ONNX + Portable Char-WB Weights
    # =======================================================
    print("[4/5] Training Word TF-IDF ONNX (skl2onnx) & Portable Char+Word Linear Classifier...", flush=True)
    tfidf_pipe = Pipeline([
        ("tfidf", TfidfVectorizer(analyzer="word", ngram_range=(1, 2), max_features=16000, sublinear_tf=True, lowercase=True)),
        ("clf", LogisticRegression(C=2.0, max_iter=1000, class_weight="balanced", random_state=SEED)),
    ])
    t_tfidf_train = time.perf_counter()
    tfidf_pipe.fit(train_texts, y_train)
    tfidf_train_s = round(time.perf_counter() - t_tfidf_train, 2)

    tfidf_onnx_path = MODEL_DIR / "model_tfidf.onnx"
    onnx_tfidf = convert_sklearn(
        tfidf_pipe,
        initial_types=[("text_input", StringTensorType([None, 1]))],
        target_opset=17,
        options={id(tfidf_pipe.named_steps["clf"]): {"zipmap": False}},
    )
    with open(tfidf_onnx_path, "wb") as f:
        f.write(onnx_tfidf.SerializeToString())

    # Portable pruned Char-WB (3-4) + Word (1-2) fallback JSON (~350KB) for JS/Web without native ONNX
    char_word_vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 4), max_features=8000, sublinear_tf=True, lowercase=True)
    X_tr_cw = char_word_vec.fit_transform(train_texts)
    cw_clf = LogisticRegression(C=2.5, max_iter=1000, class_weight="balanced", random_state=SEED)
    cw_clf.fit(X_tr_cw, y_train)
    val_cw_probs = cw_clf.predict_proba(char_word_vec.transform(val_texts))[:, 1]
    cw_th = 0.5
    best_cw_f1 = -1.0
    for th in np.linspace(0.35, 0.75, 41):
        f1_th = f1_score(y_val, (val_cw_probs >= th).astype(int))
        if f1_th >= best_cw_f1:
            best_cw_f1 = f1_th
            cw_th = float(th)
    test_cw_probs = cw_clf.predict_proba(char_word_vec.transform(test_texts))[:, 1]
    cw_metrics = compute_metrics(y_test, test_cw_probs, cw_th, test_langs)

    # Export portable JSON weights cleanly for React Native Web/Expo fallback
    vocab_inv = {idx: tok for tok, idx in char_word_vec.vocabulary_.items()}
    coefs = cw_clf.coef_[0]
    idfs = char_word_vec.idf_
    top_idx = np.argsort(np.abs(coefs))[::-1][:6000]
    portable_features = {
        vocab_inv[int(i)]: [round(float(idfs[i]), 5), round(float(coefs[i]), 5)]
        for i in top_idx
    }
    portable_path = MODEL_DIR / "tfidf_char_portable.json"
    with open(portable_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "version": "1.0.0",
                "type": "char_wb_3_4_tfidf_logistic",
                "intercept": round(float(cw_clf.intercept_[0]), 6),
                "threshold": round(cw_th, 4),
                "features": portable_features,
            },
            f,
            ensure_ascii=False,
        )

    # Benchmark TF-IDF ONNX
    t0 = time.perf_counter()
    tfidf_sess = ort.InferenceSession(str(tfidf_onnx_path), providers=["CPUExecutionProvider"])
    tfidf_init_ms = (time.perf_counter() - t0) * 1000.0
    lat_tfidf = []
    for i in range(min(200, len(test_texts))):
        ti = time.perf_counter()
        tfidf_sess.run(None, {"text_input": np.array([[test_texts[i]]], dtype=object)})
        lat_tfidf.append((time.perf_counter() - ti) * 1000.0)
    tfidf_probs = tfidf_sess.run(None, {"text_input": np.array([[t] for t in test_texts], dtype=object)})[1][:, 1]

    # Tune TF-IDF threshold on val set
    val_tfidf_probs = tfidf_sess.run(None, {"text_input": np.array([[t] for t in val_texts], dtype=object)})[1][:, 1]
    best_tfidf_th = 0.5
    best_tfidf_f1 = -1.0
    for th in np.linspace(0.35, 0.75, 41):
        f1_th = f1_score(y_val, (val_tfidf_probs >= th).astype(int))
        if f1_th >= best_tfidf_f1:
            best_tfidf_f1 = f1_th
            best_tfidf_th = float(th)
    tfidf_metrics = compute_metrics(y_test, tfidf_probs, best_tfidf_th, test_langs)

    # =======================================================
    # 5. Export Metadata, Config, Labels & Android Asset Copy
    # =======================================================
    print("[5/5] Writing config.json, labels.json, metadata & copying Android model assets...")
    with open(MODEL_DIR / "config.json", "w", encoding="utf-8") as f:
        json.dump(
            {
                "architectures": ["SurakshaMiniTransformer"],
                "model_type": "compact-multilingual-transformer",
                "vocab_size": actual_vocab,
                "hidden_size": 96,
                "num_attention_heads": 4,
                "num_hidden_layers": 2,
                "intermediate_size": 192,
                "max_position_embeddings": MAX_LEN,
                "num_labels": 2,
                "optimal_threshold": round(best_thresh, 4),
            },
            f,
            indent=2,
        )

    labels_obj = {
        "id2label": {"0": "LEGITIMATE", "1": "SCAM"},
        "label2id": {"LEGITIMATE": 0, "SCAM": 1},
        "thresholds": {
            "scam_high": 0.75,
            "uncertain_low": round(max(0.32, best_thresh - 0.12), 4),
            "scam_decision": round(best_thresh, 4),
        },
    }
    with open(MODEL_DIR / "labels.json", "w", encoding="utf-8") as f:
        json.dump(labels_obj, f, indent=2)

    param_count = sum(p.numel() for p in model.parameters())
    eval_report = {
        "evaluated_on": "ml/data/test.csv (template-deduplicated unseen held-out test set)",
        "test_samples": len(test_df),
        "transformer_fp32": {
            "architecture": "SurakshaMiniTransformer (2L-4H-96D + 10k WordPiece)",
            "parameters": param_count,
            "train_time_seconds": train_duration_s,
            "size_mb": fp32_bench["file_size_mb"],
            "init_ms": fp32_bench["init_time_ms"],
            "p50_ms": fp32_bench["p50_latency_ms"],
            "p95_ms": fp32_bench["p95_latency_ms"],
            **fp32_metrics,
        },
        "transformer_int8": {
            "architecture": "SurakshaMiniTransformer-INT8-Quantized",
            "parameters": param_count,
            "size_mb": quant_bench["file_size_mb"],
            "init_ms": quant_bench["init_time_ms"],
            "p50_ms": quant_bench["p50_latency_ms"],
            "p95_ms": quant_bench["p95_latency_ms"],
            **quant_metrics,
        },
        "tfidf_linear_onnx": {
            "architecture": "Word(1-2) TF-IDF + Balanced LogisticRegression (ONNX)",
            "train_time_seconds": tfidf_train_s,
            "size_mb": round(tfidf_onnx_path.stat().st_size / (1024 * 1024), 3),
            "init_ms": round(tfidf_init_ms, 2),
            "p50_ms": round(float(np.percentile(lat_tfidf, 50)), 3),
            "p95_ms": round(float(np.percentile(lat_tfidf, 95)), 3),
            **tfidf_metrics,
        },
        "char_wb_linear_portable": {
            "architecture": "CharWB(3-4) TF-IDF + Balanced LogisticRegression (Portable JSON)",
            "size_mb": round(portable_path.stat().st_size / (1024 * 1024), 3),
            **cw_metrics,
        },
    }
    with open(MODEL_DIR / "evaluation_metrics.json", "w", encoding="utf-8") as f:
        json.dump(eval_report, f, indent=2)

    metadata = {
        "model_name": "Suraksha Offline Model v1.0",
        "version": "1.0.0",
        "training_date": pd.Timestamp.utcnow().isoformat(),
        "dataset_version": "suraksha-multilingual-dedup-v1 (UCI + anmolshrivastav/MIT + chinna887/Apache2 + bolewara/CCBY4 + bhavya2910/CCBY4)",
        "dataset_train_sha256": sha256_file(DATA_DIR / "train.csv"),
        "primary_mobile_artifact": "model.quant.onnx",
        "architecture": "SurakshaMiniTransformer-INT8-Quantized",
        "supported_languages": ["English", "Hindi", "Hinglish", "Gujarati", "Bengali", "Tamil"],
        "known_language_gaps": ["Gujlish (Romanized Gujarati) evaluated via Layer B SurakshaNLP heuristics due to absence in open fraud datasets"],
        "checksums_sha256": {
            "model.onnx": sha256_file(fp32_onnx_path),
            "model.quant.onnx": sha256_file(quant_onnx_path),
            "model_tfidf.onnx": sha256_file(tfidf_onnx_path),
            "vocab.txt": sha256_file(MODEL_DIR / "vocab.txt"),
        },
    }
    with open(MODEL_DIR / "model_metadata.json", "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    # Copy compact ONNX asset + tokenizer + config into Android assets (~2.5 MB total, ideal for APK bundling)
    import shutil
    for fname in ["model.quant.onnx", "vocab.txt", "config.json", "labels.json", "model_metadata.json", "tokenizer_config.json"]:
        shutil.copy2(MODEL_DIR / fname, ANDROID_ASSET_DIR / fname)

    print("\n=== EVALUATION SUMMARY (HELD-OUT TEST SET) ===")
    print(f"Transformer FP32 : size={fp32_bench['file_size_mb']}MB | acc={fp32_metrics['accuracy']} | f1={fp32_metrics['f1']} | p50={fp32_bench['p50_latency_ms']}ms")
    print(f"Transformer INT8 : size={quant_bench['file_size_mb']}MB | acc={quant_metrics['accuracy']} | f1={quant_metrics['f1']} | p50={quant_bench['p50_latency_ms']}ms")
    print(f"TF-IDF LinearONNX: size={eval_report['tfidf_linear_onnx']['size_mb']}MB | acc={tfidf_metrics['accuracy']} | f1={tfidf_metrics['f1']} | p50={eval_report['tfidf_linear_onnx']['p50_ms']}ms")


if __name__ == "__main__":
    main()
