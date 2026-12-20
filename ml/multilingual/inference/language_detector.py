"""
SURAKSHA AI — 14-Mode Indian Language Detector (Unicode + Hinglish Heuristics)

Used by the multilingual cybersecurity classification pipeline and evaluation suite.
No external network calls; runs in sub-millisecond time.
"""
import re

HINGLISH_MARKERS = re.compile(
    r"\b(koi|mujhe|mera|meri|mere|dhamki|paisa|paise|kaise|kya|karo|karoon|karna|"
    r"nahi|hai|ho\s+gaya|ho\s+gya|bata|batao|bataiye|madad|aapka|aapke|turant|"
    r"account\s+band|kat\s+gaye|kijiye|dijiye|bhaiya|sir\s+ji)\b",
    re.IGNORECASE,
)

MARATHI_MARKERS = re.compile(
    r"(आहे|नाही|माझा|माझी|माझे|तुमचे|धमकी|पैसे|करा|खाते|लगेच)"
)

ASSAMESE_MARKERS = re.compile(r"[\u09F0\u09F1]")


def detect_language(text: str) -> str:
    """Return ISO-like language code across SURAKSHA AI's 14 supported modes."""
    s = (text or "").strip()
    if not s:
        return "en"

    if re.search(r"[\u0980-\u09FF]", s):
        if ASSAMESE_MARKERS.search(s):
            return "as"
        return "bn"
    if re.search(r"[\u0B80-\u0BFF]", s):
        return "ta"
    if re.search(r"[\u0C00-\u0C7F]", s):
        return "te"
    if re.search(r"[\u0A80-\u0AFF]", s):
        return "gu"
    if re.search(r"[\u0C80-\u0CFF]", s):
        return "kn"
    if re.search(r"[\u0D00-\u0D7F]", s):
        return "ml"
    if re.search(r"[\u0A00-\u0A7F]", s):
        return "pa"
    if re.search(r"[\u0B00-\u0B7F]", s):
        return "or"
    if re.search(r"[\u0600-\u06FF]", s):
        return "ur"
    if re.search(r"[\u0900-\u097F]", s):
        if MARATHI_MARKERS.search(s):
            return "mr"
        return "hi"
    if HINGLISH_MARKERS.search(s):
        return "hi-Latn"
    return "en"
