# SurakshaNLP™ — Custom Multilingual Scam AI Training Guide

This guide provides a beginner-friendly, step-by-step blueprint for collecting datasets, fine-tuning your own Indian multilingual AI model (e.g. **Google MuRIL** or **IndicBERT**), and deploying it as a private REST API for Suraksha AI.

---

## 🗺️ 10-Step Practical Training Roadmap

```mermaid
graph TD
    A[Step 1: Dataset Collection] --> B[Step 2: CSV / JSON Structuring]
    B --> C[Step 3: PII & Data Cleaning]
    C --> D[Step 4: Train / Val / Test Split]
    D --> E[Step 5: Multilingual Fine-Tuning MuRIL]
    E --> F[Step 6: Evaluation Metrics F1 / Precision]
    F --> G[Step 7: Code-Mixed Stress Testing]
    G --> H[Step 8: Export ONNX / PyTorch Model]
    H --> I[Step 9: FastAPI / Flask Model Server]
    I --> J[Step 10: Suraksha Backend Integration]
```

---

### Step 1: Collect Scam and Safe Examples

Collect authentic communications across everyday Indian channels (SMS, WhatsApp, Telegram, Email, and VoIP call transcripts).

**Target Categories**:
1. `DIGITAL_ARREST`: Fake CBI, Police, Supreme Court Skype threats.
2. `BANK_KYC`: SBI YONO, HDFC NetBanking expiration links.
3. `ELECTRICITY_BILL`: Discom power cut at 9:30 PM threats.
4. `FAMILY_EMERGENCY`: Son/daughter arrested or hospital sobbing audio scripts.
5. `PART_TIME_JOB`: YouTube like, Google Maps review task scams.
6. `LOTTERY_PRIZE`: KBC ₹25 Lakh lottery audio.
7. `SAFE_COMMUNICATION`: Genuine bank OTPs, delivery updates, family chats.

---

### Step 2: Store in Clean CSV / JSON Format

Create a dataset table with the following schema:

```csv
text,is_scam,scam_category,risk_level,language,manipulation_tactics
"Aapka SBI account aaj block ho jayega turant update karein http://sbi-kyc.in",1,BANK_KYC,HIGH,Hinglish,"Urgency,Fear,DataExtraction"
"તમારું PGVCL Electricity બિલ આજે રાત્રે 9:30 કટ થશે તાત્કાલિક call કરો",1,ELECTRICITY_BILL,CRITICAL,Gujlish,"Urgency,Fear,Authority"
"Dear Customer, your OTP for HDFC NetBanking transaction is 481920. Do not share.",0,SAFE,SAFE,English,"None"
```

---

### Step 3: Clean Personal Information (PII)

Before training, scrub real personal details using regex replacements:
- Replace real 10-digit mobile numbers with `<PHONE_NUMBER>`
- Replace real 16-digit card / bank numbers with `<ACCOUNT_NO>`
- Replace real citizen names with `<PERSON_NAME>`

---

### Step 4: Split into Train, Validation, and Test Sets

Use an 80 / 10 / 10 stratified split:
- **Training Set (80%)**: Used by the transformer to learn weights.
- **Validation Set (10%)**: Used during training to prevent overfitting.
- **Test Set (10%)**: Kept hidden until final evaluation.

---

### Step 5: Fine-Tune a Multilingual Transformer

We recommend **Google MuRIL** (`google/muril-base-cased`) or **IndicBERT** because they are pre-trained on 17 Indian languages and Romanized Hinglish/Gujlish scripts.

**Python Training Script (`train_surakshanlp.py`)**:
```python
from transformers import AutoTokenizer, AutoModelForSequenceClassification, Trainer, TrainingArguments
from datasets import load_dataset

# 1. Load Pretrained Indian Multilingual Model
MODEL_NAME = "google/muril-base-cased"
tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
model = AutoModelForSequenceClassification.from_pretrained(MODEL_NAME, num_labels=5)

# 2. Tokenize Dataset
dataset = load_dataset('csv', data_files={'train': 'train.csv', 'test': 'test.csv'})
def tokenize_fn(examples):
    return tokenizer(examples['text'], padding="max_length", truncation=True, max_length=128)

tokenized = dataset.map(tokenize_fn, batched=True)

# 3. Training Hyperparameters
training_args = TrainingArguments(
    output_dir="./suraksha_nlp_model",
    learning_rate=2e-5,
    per_device_train_batch_size=16,
    num_train_epochs=4,
    weight_decay=0.01,
    evaluation_strategy="epoch",
    save_strategy="epoch",
    load_best_model_at_end=True,
)

# 4. Train
trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=tokenized['train'],
    eval_dataset=tokenized['test'],
)
trainer.train()

# 5. Save Final Model
model.save_pretrained("./final_suraksha_nlp")
tokenizer.save_pretrained("./final_suraksha_nlp")
print("SurakshaNLP Model Saved Successfully!")
```

---

### Step 6: Evaluate Model Performance

Evaluate key metrics:
- **Precision**: How many flagged scams were actual scams (minimizes false alarms).
- **Recall**: What percentage of real scams were caught (minimizes missed dangers).
- **F1-Score**: Harmonic mean of Precision and Recall (target: $\ge 0.94$).
- **Confusion Matrix**: Check if safe bank OTPs are ever confused with scams.

---

### Step 7: Code-Mixed Stress Testing

Test the model specifically on challenging mixed sentences:
- *"Bhai aapka electricity bill baaki hai PGVCL payment turant karo"* (Hindi + Gujarati + English mix)
- *"Aapke bete ko narcotics police ne pakad liya hai Skype pe baat karo"* (Hinglish coercion)

---

### Step 8 & 9: Deploy as a Fast REST API

Deploy your trained model using **FastAPI**:

```python
from fastapi import FastAPI
from pydantic import BaseModel
from transformers import pipeline

app = FastAPI(title="SurakshaNLP Inference API")
classifier = pipeline("text-classification", model="./final_suraksha_nlp", tokenizer="./final_suraksha_nlp")

class ScanRequest(BaseModel):
    text: str

@app.post("/predict")
def predict_scam(req: ScanRequest):
    result = classifier(req.text)[0]
    return {
        "risk_level": result["label"],
        "confidence_score": round(result["score"] * 100, 2),
        "model_version": "SurakshaNLP-MuRIL-v1.0"
    }
```

Run with: `uvicorn main:app --host 0.0.0.0 --port 8000`

---

### Step 10: Connect Suraksha AI Backend to Your Custom Model

In `server/index.js`, route AI scan calls to your local/cloud SurakshaNLP FastAPI endpoint:

```javascript
const response = await fetch('http://localhost:8000/predict', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ text: userMessage })
});
```

---

## 🎯 Summary

With this phased approach, Suraksha AI starts immediately with our resilient on-device heuristics & backend triage engine, and can seamlessly transition to your own fine-tuned MuRIL transformer model as your dataset grows!
