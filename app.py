from fastapi import FastAPI
from pydantic import BaseModel
from transformers import AutoTokenizer, AutoModelForSequenceClassification
import torch

app = FastAPI(
    title="Suraksha NLP API",
    version="1.0"
)

MODEL_ID = "Bipin-Pal/suraksha-nlp-muril"

print("Loading Suraksha NLP model...")

tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)
model = AutoModelForSequenceClassification.from_pretrained(MODEL_ID)

model.eval()

class ScanRequest(BaseModel):
    text: str


@app.get("/")
def home():
    return {
        "status": "running",
        "model": "SurakshaNLP-MuRIL"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "model": MODEL_ID
    }


@app.post("/predict")
def predict(request: ScanRequest):

    inputs = tokenizer(
        request.text,
        return_tensors="pt",
        truncation=True,
        max_length=128,
        padding=True
    )

    with torch.no_grad():
        outputs = model(**inputs)

    probabilities = torch.softmax(outputs.logits, dim=1)
    prediction = torch.argmax(probabilities, dim=1).item()

    confidence = probabilities[0][prediction].item() * 100

    if prediction == 1:
        risk_level = "HIGH" if confidence >= 80 else "SUSPICIOUS"
        category = "SCAM_DETECTED"
    else:
        risk_level = "SAFE"
        category = "SAFE"

    return {
        "risk_level": risk_level,
        "confidence_score": round(confidence, 2),
        "scam_category": category,
        "model_version": "SurakshaNLP-MuRIL-v1.0"
    }
