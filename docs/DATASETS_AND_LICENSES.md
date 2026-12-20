# Suraksha AI — Dataset Sources, Licenses, Auditing & Limitations

All training and evaluation data used by Suraksha AI's offline multilingual models come from verified public open-licensed corpora and documented official cybercrime advisories. No private conversations or unauthorized scrapes were collected.

---

## 1. Public Labeled Datasets Collected

| Dataset ID | Source URL | License | Languages Covered | Raw Rows Used | Unique Rows After Dedup | Label Definitions | Limitations |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| **`ucirvine/sms_spam`** | https://archive.ics.uci.edu/dataset/228/sms+spam+collection & https://huggingface.co/datasets/ucirvine/sms_spam | CC BY 4.0 / UCI Research | English | 5,562 | 5,152 | `0`: ham (legitimate), `1`: spam | Older 2011 UK/Singapore English SMS corpus; lacks Indian UPI/KYC terminology |
| **`anmolshrivastav/scam_ham_india_14_languages`** | https://huggingface.co/datasets/anmolshrivastav/scam_ham_india_14_languages | MIT License | Hindi, Hinglish, Gujarati, Bengali, Tamil, English (subset of 14 languages) | 6,000 | 4,475 | `0`: legitimate ham, `1`: Indian scam | Balanced template generation causes Tamil native unique templates (`101` after capping) to be smaller than raw rows |
| **`chinna887/Indian_Cyber_Scam_PhoneCall_Hinglish_Dataset`** | https://huggingface.co/datasets/chinna887/Indian_Cyber_Scam_PhoneCall_Hinglish_Dataset | Apache-2.0 | Hinglish | 10,000 | 743 | `0`: none/legit, `1`: scam (`police_digital_arrest`, `police_blackmail`, `bank_kyc`, `aadhaar`, `amazon`, `lottery`, `relative`) | **92.6% duplicate/templated rows** before deduplication; aggressively deduplicated via `template_group` |
| **`bolewara/hinglish-scam-text-dataset`** | https://huggingface.co/datasets/bolewara/hinglish-scam-text-dataset | CC-BY-4.0 | English, Hinglish | 3,787 | 87 unique beyond UCI overlap | `0`: ham, `1`: scam/spam | Heavy overlap with `ucirvine/sms_spam` English messages; exact deduplication removed overlapping records cleanly |
| **`bhavya2910/indian-scam-sms-synthetic-audited`** | https://huggingface.co/datasets/bhavya2910/indian-scam-sms-synthetic-audited | CC-BY-4.0 | English, Hindi, Hinglish, Tamil-Romanized (`ta_en`), Bengali-Romanized (`bn_en`) | 1,328 | 1,328 | `safe` (`0`) vs `scam` (`1`) + `scam_type` (`fake_kyc`, `electricity_bill`, `courier_customs`, `lottery`, `job_offer`, `loan_offer`, `fake_bank_otp`) | Synthetic audited generation; Telugu/Marathi subsets excluded as outside project report languages |

---

## 2. Official Indian Cybercrime & Fraud Advisories (Used for Layer B Rule Engineering)

Official advisories are **not** scraped as raw labeled datasets; instead, verified modus operandi were codified into explainable Layer B `SurakshaNLP` heuristics and action playbooks:

- **Indian Cyber Crime Coordination Centre (I4C / MHA)**: https://cybercrime.gov.in/ (Digital Arrest / video call coercion, Cyber Helpline `1930`, pre-paid task frauds)
- **Reserve Bank of India (RBI)**: https://www.rbi.org.in/ (RBI *Be(A)Ware* booklet, fake KYC expiry links, remote screen-sharing APK traps, lottery/advance-fee frauds)
- **CERT-In**: https://www.cert-in.org.in/ (Phishing, malicious APK distribution, homograph/spoofed banking domains)
- **NPCI**: https://www.npci.org.in/ (UPI collect-request fraud, QR scan-to-receive deception, PIN-for-credit myths)
- **TRAI**: https://trai.gov.in/ (Fake SIM disconnection IVR/SMS threats, header DND compliance)

---

## 3. Deduplication, Anti-Leakage Splitting & Dataset Totals

Executed by [`ml/scripts/prepare_dataset.py`](file:///d:/projects/suraksha%20ai%20app/ml/scripts/prepare_dataset.py):
- **Raw collected rows**: `26,677`
- **After exact case/whitespace normalized SHA-256 deduplication**: `12,766`
- **After masking digits/URLs/UPI (`<num>`, `<url>`, `<upi>`) and capping at max 3 variations per template**: **`11,785`**
- **Leak-free `GroupShuffleSplit` on `template_group`** (`0` shared template groups between splits):
  - **Train (`train.csv`)**: `9,411` (`6,114` legitimate / `3,297` scam)
  - **Validation (`val.csv`)**: `1,183` (`777` legitimate / `406` scam)
  - **Test (`test.csv`)**: `1,191` (`764` legitimate / `427` scam)

### Language Coverage & Explicit Limitations
| Language | Total Unique Rows | Held-Out Test Rows | Honest Coverage Assessment |
| :--- | :---: | :---: | :--- |
| English | 6,297 | 654 | High coverage across real SMS + Indian frauds |
| Hinglish | 2,351 | 225 | Strong coverage across KYC, digital arrest, utility, loan, lottery |
| Hindi (Devanagari) | 994 | 111 | Good coverage (`anmolshrivastav` + `bhavya2910`) |
| Bengali (Native + Romanized) | 1,078 (`948` + `130`) | 87 (`75` + `12`) | Native script strong; Romanized (`bn_en`) small sample (`12` test) |
| Gujarati (Native Script) | 843 | 83 | Good native script coverage (`anmolshrivastav`) |
| Tamil (Native + Romanized) | 222 (`101` + `121`) | 31 (`15` + `16`) | Limited unique native templates (`15` test); evaluated transparently with small-sample caveat |
| **Gujlish (Romanized Gujarati)** | **0** | **0** | **Dataset Gap**: No open-licensed fraud dataset currently provides labeled Gujlish examples. Handled explicitly by Layer B `SurakshaNLP` Gujlish transliteration rules and documented as an unsupported ML training language until labeled Gujlish data is collected. |
