"""
Suraksha AI — Real Multilingual Scam Dataset Acquisition & Preparation Pipeline
Sources (all verified open licenses):
  1. ucirvine/sms_spam (UCI SMS Spam Collection, English)
  2. anmolshrivastav/scam_ham_india_14_languages (MIT License — Indian 14 languages)
  3. bolewara/hinglish-scam-text-dataset (CC-BY-4.0 — English/Hinglish fraud & safe texts)
  4. chinna887/Indian_Cyber_Scam_PhoneCall_Hinglish_Dataset (Apache-2.0 — Hinglish scam categories)
  5. bhavya2910/indian-scam-sms-synthetic-audited (CC-BY-4.0 — Audited Indian multilingual SMS)

Guarantees:
  - Exact text + template-normalized deduplication BEFORE splitting
  - GroupShuffleSplit on template hash so parameterized variants never leak across splits
  - Honest per-source, per-language, and per-label audit statistics saved to dataset_summary.json
"""

import hashlib
import json
import os
import re
from pathlib import Path
from collections import Counter

import pandas as pd
from datasets import load_dataset
from sklearn.model_selection import GroupShuffleSplit

ROOT_DIR = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT_DIR / "ml" / "data"
OUT_DIR.mkdir(parents=True, exist_ok=True)

TARGET_LANGUAGES = {"English", "Hindi", "Hinglish", "Gujarati", "Bengali", "Tamil"}

LANG_NORMALIZE = {
    "en": "English",
    "english": "English",
    "hi": "Hindi",
    "hindi": "Hindi",
    "hinglish": "Hinglish",
    "gu": "Gujarati",
    "gujarati": "Gujarati",
    "bn": "Bengali",
    "bn_en": "Bengali",
    "bengali": "Bengali",
    "ta": "Tamil",
    "ta_en": "Tamil",
    "tamil": "Tamil",
}


def clean_text(text: str) -> str:
    if not isinstance(text, str):
        return ""
    return re.sub(r"\s+", " ", text).strip()


def template_fingerprint(text: str) -> str:
    """Mask numbers, URLs, and UPI IDs to prevent parameterized template leakage across splits."""
    s = clean_text(text).lower()
    s = re.sub(r"https?://\S+|www\.\S+", "<url>", s)
    s = re.sub(r"[a-z0-9._-]+@[a-z0-9]+", "<upi>", s)
    s = re.sub(r"\d+", "<num>", s)
    s = re.sub(r"[^\w\s<>]", "", s)
    return hashlib.sha256(s.encode("utf-8")).hexdigest()[:24]


def detect_script_fallback(text: str, declared: str) -> str:
    if declared in TARGET_LANGUAGES:
        if declared in {"Bengali", "Tamil"}:
            # Distinguish Romanized bn_en / ta_en from native script accurately
            if declared == "Bengali" and not re.search(r"[\u0980-\u09FF]", text):
                return "Bengali-Romanized"
            if declared == "Tamil" and not re.search(r"[\u0B80-\u0BFF]", text):
                return "Tamil-Romanized"
        return declared
    return declared


def map_category(raw_cat: str, label: int, text: str) -> str:
    if label == 0:
        return "SAFE"
    c = (raw_cat or "").lower()
    t = text.lower()
    if "digital_arrest" in c or "blackmail" in c or "digital arrest" in t or "skype" in t or "cbi" in t:
        return "DIGITAL_ARREST"
    if "kyc" in c or "aadhaar" in c or "bank" in c or "kyc" in t or "account block" in t:
        return "BANK_KYC"
    if "electricity" in c or "electricity" in t or "bijli" in t or "discom" in t:
        return "ELECTRICITY_UTILITY"
    if "courier" in c or "customs" in c or "amazon" in c or "parcel" in t or "fedex" in t:
        return "COURIER_CUSTOMS"
    if "lottery" in c or "lottery" in t or "kbc" in t or "prize" in t:
        return "LOTTERY_PRIZE"
    if "job" in c or "loan" in c or "earn daily" in t or "part time" in t:
        return "JOB_LOAN_INVESTMENT"
    if "relative" in c or "accident" in t or "hospital" in t:
        return "FAMILY_EXTORTION"
    return "GENERAL_SCAM"


def collect_records():
    rows = []
    source_stats = {}

    # 1. UCI SMS Spam Collection (English)
    ds_uci = load_dataset("ucirvine/sms_spam")
    uci_count = 0
    for split in ds_uci:
        for r in ds_uci[split]:
            txt = clean_text(r.get("sms", ""))
            if len(txt) < 4:
                continue
            lbl = 1 if int(r["label"]) == 1 else 0
            rows.append({
                "text": txt,
                "label": lbl,
                "language": "English",
                "scam_category": map_category("", lbl, txt),
                "source": "ucirvine/sms_spam",
                "license": "CC-BY-4.0 / UCI Research",
            })
            uci_count += 1
    source_stats["ucirvine/sms_spam"] = uci_count

    # 2. anmolshrivastav/scam_ham_india_14_languages (MIT) — Target Indian Languages + English
    ds_ind = load_dataset("anmolshrivastav/scam_ham_india_14_languages")
    ind_count = 0
    for split in ds_ind:
        for r in ds_ind[split]:
            lang = LANG_NORMALIZE.get(str(r.get("language", "")).strip().lower(), "")
            if lang not in TARGET_LANGUAGES:
                continue
            txt = clean_text(r.get("text", ""))
            if len(txt) < 4:
                continue
            lbl = 1 if int(r["label"]) == 1 else 0
            rows.append({
                "text": txt,
                "label": lbl,
                "language": lang,
                "scam_category": map_category("", lbl, txt),
                "source": "anmolshrivastav/scam_ham_india_14_languages",
                "license": "MIT",
            })
            ind_count += 1
    source_stats["anmolshrivastav/scam_ham_india_14_languages"] = ind_count

    # 3. bolewara/hinglish-scam-text-dataset (CC-BY-4.0)
    ds_bol = load_dataset("bolewara/hinglish-scam-text-dataset")
    bol_count = 0
    for split in ds_bol:
        for r in ds_bol[split]:
            item = r.get("rows", r)
            txt = clean_text(item.get("text", ""))
            if len(txt) < 4:
                continue
            lbl = 1 if int(item["label"]) == 1 else 0
            is_hinglish = bool(re.search(r"\b(aapka|karo|hai|nahi|turant|paisa|paise|bhai|kijiye|hoga|liye|mat|band)\b", txt, re.I))
            lang = "Hinglish" if is_hinglish else "English"
            rows.append({
                "text": txt,
                "label": lbl,
                "language": lang,
                "scam_category": map_category("", lbl, txt),
                "source": "bolewara/hinglish-scam-text-dataset",
                "license": "CC-BY-4.0",
            })
            bol_count += 1
    source_stats["bolewara/hinglish-scam-text-dataset"] = bol_count

    # 4. chinna887/Indian_Cyber_Scam_PhoneCall_Hinglish_Dataset (Apache-2.0)
    ds_chi = load_dataset("chinna887/Indian_Cyber_Scam_PhoneCall_Hinglish_Dataset")
    chi_count = 0
    for split in ds_chi:
        for r in ds_chi[split]:
            txt = clean_text(r.get("text", ""))
            if len(txt) < 4:
                continue
            lbl = 1 if int(r["label"]) == 1 else 0
            rows.append({
                "text": txt,
                "label": lbl,
                "language": "Hinglish",
                "scam_category": map_category(str(r.get("scam_category", "")), lbl, txt),
                "source": "chinna887/Indian_Cyber_Scam_PhoneCall_Hinglish_Dataset",
                "license": "Apache-2.0",
            })
            chi_count += 1
    source_stats["chinna887/Indian_Cyber_Scam_PhoneCall_Hinglish_Dataset"] = chi_count

    # 5. bhavya2910/indian-scam-sms-synthetic-audited (CC-BY-4.0)
    ds_bha = load_dataset("bhavya2910/indian-scam-sms-synthetic-audited")
    bha_count = 0
    for split in ds_bha:
        for r in ds_bha[split]:
            raw_lang = str(r.get("language", "")).strip().lower()
            lang = LANG_NORMALIZE.get(raw_lang, "")
            if not lang:
                continue
            txt = clean_text(r.get("text", ""))
            if len(txt) < 4:
                continue
            lang = detect_script_fallback(txt, lang)
            lbl = 1 if str(r.get("label", "")).strip().lower() in {"1", "scam", "spam"} else 0
            rows.append({
                "text": txt,
                "label": lbl,
                "language": lang,
                "scam_category": map_category(str(r.get("scam_type", "")), lbl, txt),
                "source": "bhavya2910/indian-scam-sms-synthetic-audited",
                "license": "CC-BY-4.0",
            })
            bha_count += 1
    source_stats["bhavya2910/indian-scam-sms-synthetic-audited"] = bha_count

    df = pd.DataFrame(rows)
    raw_total = len(df)

    # Exact duplicate removal (case/whitespace normalized)
    df["norm_hash"] = df["text"].apply(lambda x: hashlib.sha256(clean_text(x).lower().encode("utf-8")).hexdigest()[:24])
    df = df.drop_duplicates(subset=["norm_hash"]).reset_index(drop=True)
    after_exact_dedup = len(df)

    # Template near-duplicate group ID for leak-free splitting
    df["template_group"] = df["text"].apply(template_fingerprint)
    # Keep at most 3 near-duplicate variations per template group to prevent synthetic template dominance
    df = df.groupby("template_group", group_keys=False).head(3).reset_index(drop=True)
    after_template_cap = len(df)

    # GroupShuffleSplit (no template group can appear in multiple splits)
    gss1 = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=42)
    train_idx, temp_idx = next(gss1.split(df, df["label"], groups=df["template_group"]))
    train_df = df.iloc[train_idx].reset_index(drop=True)
    temp_df = df.iloc[temp_idx].reset_index(drop=True)

    gss2 = GroupShuffleSplit(n_splits=1, test_size=0.50, random_state=42)
    val_idx, test_idx = next(gss2.split(temp_df, temp_df["label"], groups=temp_df["template_group"]))
    val_df = temp_df.iloc[val_idx].reset_index(drop=True)
    test_df = temp_df.iloc[test_idx].reset_index(drop=True)

    # Zero-leakage assertion
    train_groups = set(train_df["template_group"])
    val_groups = set(val_df["template_group"])
    test_groups = set(test_df["template_group"])
    assert len(train_groups & test_groups) == 0, "Template leakage detected between train and test!"
    assert len(train_groups & val_groups) == 0, "Template leakage detected between train and val!"
    assert len(val_groups & test_groups) == 0, "Template leakage detected between val and test!"

    cols = ["text", "label", "language", "scam_category", "source", "license", "template_group"]
    train_df[cols].to_csv(OUT_DIR / "train.csv", index=False)
    val_df[cols].to_csv(OUT_DIR / "val.csv", index=False)
    test_df[cols].to_csv(OUT_DIR / "test.csv", index=False)

    summary = {
        "raw_collected_rows": raw_total,
        "after_exact_dedup": after_exact_dedup,
        "after_template_cap_max3": after_template_cap,
        "split_sizes": {"train": len(train_df), "val": len(val_df), "test": len(test_df)},
        "label_distribution": {
            "train": {str(k): int(v) for k, v in Counter(train_df["label"]).items()},
            "val": {str(k): int(v) for k, v in Counter(val_df["label"]).items()},
            "test": {str(k): int(v) for k, v in Counter(test_df["label"]).items()},
        },
        "language_distribution_total": {str(k): int(v) for k, v in Counter(df["language"]).items()},
        "language_distribution_test": {str(k): int(v) for k, v in Counter(test_df["language"]).items()},
        "source_raw_counts": source_stats,
        "source_after_dedup_counts": {str(k): int(v) for k, v in Counter(df["source"]).items()},
        "limitations": [
            "Gujlish (Romanized Gujarati) has 0 verified scam/ham examples in public open-licensed datasets; handled explicitly via SurakshaNLP Layer B + documented advisory rules rather than fabricated labels.",
            "Telugu/Marathi rows from bhavya2910 were excluded because they are outside the 7 project report languages."
        ],
    }
    with open(OUT_DIR / "dataset_summary.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)

    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    collect_records()
