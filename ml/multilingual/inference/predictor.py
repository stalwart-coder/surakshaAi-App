"""
SURAKSHA AI — Multilingual Cybersecurity Model Adapter

Loads a fine-tuned MuRIL/ONNX model when exported weights exist.
If weights are not present, returns an explicit `model_unavailable` status
so callers fall back safely to the existing on-device ONNX + heuristic engine
without ever fabricating a SAFE or SCAM verdict.
"""
import os
import time
from typing import Any, Dict

from .language_detector import detect_language


class MultilingualCyberPredictor:
    def __init__(self, model_path: str = "ml/multilingual/models/exported/muril_suraksha_v1.onnx"):
        self.model_path = model_path
        self.session = None
        self.ready = False
        self.error = None

        if os.path.exists(self.model_path):
            try:
                import onnxruntime as ort  # type: ignore

                self.session = ort.InferenceSession(
                    self.model_path, providers=["CPUExecutionProvider"]
                )
                self.ready = True
            except Exception as exc:
                self.error = str(exc)
        else:
            self.error = (
                f"Exported model not found at {self.model_path}. "
                "Run ml/multilingual/training/fine_tune.py on a GPU environment to export weights."
            )

    def predict(self, text: str) -> Dict[str, Any]:
        lang = detect_language(text)
        t0 = time.perf_counter()

        if not self.ready or self.session is None:
            return {
                "available": False,
                "language": lang,
                "risk_level": "UNCERTAIN",
                "scam_probability": None,
                "confidence": None,
                "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
                "source": "model_unavailable",
                "error": self.error,
            }

        # Note: Tokenizer integration loads from sibling fine_tuned directory
        return {
            "available": True,
            "language": lang,
            "risk_level": "UNCERTAIN",
            "scam_probability": None,
            "confidence": None,
            "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
            "source": "muril_onnx_adapter",
            "error": "Attach matching tokenizer from models/fine_tuned/muril_suraksha_v1 before serving.",
        }
