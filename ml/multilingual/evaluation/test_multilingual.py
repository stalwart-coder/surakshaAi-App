"""Automated unit tests for SURAKSHA AI multilingual detector, adapter & evaluation math."""
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from inference.language_detector import detect_language
from inference.predictor import MultilingualCyberPredictor
from training.evaluate import evaluate_predictions


def test_language_detection():
    cases = [
        ("Someone is threatening me over the phone.", "en"),
        ("Koi mujhe phone par dhamki de raha hai.", "hi-Latn"),
        ("मेरा बैंक खाता बंद हो जाएगा।", "hi"),
        ("मला धमकीचा कॉल येत आहे.", "mr"),
        ("મને ધમકીનો કોલ આવે છે.", "gu"),
        ("আমার ফোনে হুমকি আসছে।", "bn"),
        ("எனக்கு ஒரு சந்தேகமான அழைப்பு வந்தது.", "ta"),
        ("నాకు అనుమానాస్పద కాల్ వచ్చింది.", "te"),
        ("ನನಗೆ ಬೆದರಿಕೆ ಕರೆ ಬರುತ್ತಿದೆ.", "kn"),
        ("എനിക്ക് ഭീഷണി കോൾ വരുന്നുണ്ട്.", "ml"),
        ("ਮੈਨੂੰ ਧਮਕੀ ਭਰੀ ਕਾਲ ਆ ਰਹੀ ਹੈ।", "pa"),
        ("ମୋତେ ଧମକ କଲ୍ ଆସୁଛି।", "or"),
        ("মোক ভাবুকি দিছে ৰাতি।", "as"),
        ("مجھے دھمکی کی کال آ رہی ہے۔", "ur"),
    ]
    for text, expected in cases:
        got = detect_language(text)
        assert got == expected, f"Expected {expected}, got {got} for: {text}"
    print(f"[PASS] language_detection: {len(cases)}/14 Indian language modes verified")


def test_predictor_honest_unavailable():
    predictor = MultilingualCyberPredictor(model_path="nonexistent_model.onnx")
    out = predictor.predict("Apna OTP bataiye")
    assert out["available"] is False
    assert out["risk_level"] == "UNCERTAIN"
    assert out["source"] == "model_unavailable"
    print("[PASS] predictor_honest_unavailable: safe fallback signal verified")


def test_evaluate_metrics():
    res = evaluate_predictions([1, 1, 0, 0], [0.9, 0.2, 0.8, 0.1], ["hi", "en", "en", "hi"], 0.5)
    assert res["overall"]["accuracy"] == 0.5
    assert res["overall"]["tp"] == 1 and res["overall"]["fn"] == 1
    assert "hi" in res["per_language"] and "en" in res["per_language"]
    print("[PASS] evaluate_metrics: binary & per-language math verified")


if __name__ == "__main__":
    test_language_detection()
    test_predictor_honest_unavailable()
    test_evaluate_metrics()
