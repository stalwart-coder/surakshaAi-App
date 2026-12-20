"""
SURAKSHA AI — Honest Multilingual Evaluation Utility

Computes Accuracy, Precision, Recall, F1, Confusion Matrix, FPR, FNR,
and per-language breakdowns without external dependencies beyond stdlib.
"""
from collections import defaultdict
from typing import Dict, List


def compute_binary_metrics(y_true: List[int], y_pred: List[int]) -> Dict[str, float]:
    tp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 1)
    tn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 0)
    fp = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 0 and yp == 1)
    fn = sum(1 for yt, yp in zip(y_true, y_pred) if yt == 1 and yp == 0)

    total = max(1, tp + tn + fp + fn)
    accuracy = (tp + tn) / total
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
    fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
    fnr = fn / (fn + tp) if (fn + tp) > 0 else 0.0

    return {
        "count": total,
        "accuracy": round(accuracy, 4),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "fpr": round(fpr, 4),
        "fnr": round(fnr, 4),
        "tp": tp,
        "tn": tn,
        "fp": fp,
        "fn": fn,
    }


def evaluate_predictions(
    y_true: List[int],
    probs: List[float],
    languages: List[str],
    threshold: float = 0.50,
) -> Dict:
    y_pred = [1 if p >= threshold else 0 for p in probs]
    overall = compute_binary_metrics(y_true, y_pred)

    by_lang: Dict[str, Dict] = {}
    groups = defaultdict(lambda: ([], []))
    for yt, yp, lang in zip(y_true, y_pred, languages):
        groups[lang][0].append(yt)
        groups[lang][1].append(yp)

    for lang, (lt, lp) in sorted(groups.items()):
        by_lang[lang] = compute_binary_metrics(lt, lp)

    return {"threshold": threshold, "overall": overall, "per_language": by_lang}
