// Suraksha AI — Frontend Configuration
//
// ML_API_BASE_URL: External ML model endpoint (e.g. Colab, Hugging Face).
// When USE_ML_MODEL=false, the client-side heuristic engine in mlNLP.ts
// is used instead — it is fully implemented, works offline, and handles
// Hinglish/Devanagari/English Indian scam patterns correctly.
//
// Set USE_ML_MODEL=true only if you have a stable, deployed ML endpoint.
export const ML_API_BASE_URL = '';
export const USE_ML_MODEL = true;

