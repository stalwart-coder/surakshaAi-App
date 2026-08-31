// SurakshaNLP™ Backend Message Analysis Engine
// Analyzes Devanagari, Gujarati, Hinglish, Gujlish, and English text for scam signatures

const SCAM_PATTERNS = [
  {
    category: 'DIGITAL_ARREST',
    keywords: ['cbi', 'police', 'dcp', 'skype', 'narcotics', 'arrest', 'customs', 'warrant', 'court', 'cyber crime branch', 'parliament', 'taiwan', 'contraband', 'digital arrest'],
    severity: 'CRITICAL',
    title: 'Digital Arrest / Fake Law Enforcement Extortion',
    explanation: 'Scammer poses as a high-ranking Police, CBI, or Narcotics Bureau officer using Skype or WhatsApp video calls. Real police departments in India NEVER conduct video court trials or demand security clearance deposits over the phone.',
    immediateAction: 'Disconnect the video call immediately. You cannot be arrested virtually over a smartphone. Dial 1930 Cyber Helpline.',
    stepByStepPlaybook: [
      'Hang up the call immediately and block the scammer VoIP number.',
      'Do NOT transfer any "verification security deposit" or clearance amount.',
      'Check in with your family members to prevent panic.',
      'Report the caller on the National Cyber Fraud Helpline by calling 1930.',
    ],
    officialSourceWarning: 'Indian Cyber Crime Coordination Centre (I4C) official advisory: "No police officer or judge can issue digital arrests or demand money via video calls."',
    manipulationTactics: [
      { id: 't1', name: 'Authority Impersonation', intensity: 'EXTREME', description: 'Pretending to be DCP / CBI / Narcotics Police officer.' },
      { id: 't2', name: 'Fear & Legal Intimidation', intensity: 'EXTREME', description: 'Threatening non-bailable arrest warrants and asset seizure.' },
      { id: 't3', name: 'Isolation Mandate', intensity: 'HIGH', description: 'Demanding victim remain on the call without talking to family or lawyers.' },
    ],
  },
  {
    category: 'BANK_KYC_EXPIRY',
    keywords: ['sbi', 'hdfc', 'icici', 'pnb', 'axis', 'yono', 'kyc', 'pan card', 'aadhaar', 'blocked today', 'account suspended', 'update kyc', 'deactivated', 'netbanking expired', 'aaj block'],
    severity: 'HIGH',
    title: 'Urgent Bank KYC / Account Deactivation Phishing',
    explanation: 'Fake urgency alert claiming your bank account or debit card will be suspended within 24 hours unless you update KYC via an unofficial link or APK.',
    immediateAction: 'Do NOT open the link or enter your NetBanking password. Genuine banks NEVER deactivate accounts via SMS links.',
    stepByStepPlaybook: [
      'Do NOT tap the link or download any .APK application.',
      'Never enter your username, password, OTP, or debit card CVV.',
      'Check your true account status inside your official bank app (YONO SBI, HDFC Mobile, etc.).',
      'Forward the SMS to 1909 (TRAI Spam reporting).',
    ],
    officialSourceWarning: 'RBI Mandate: "Banks never send SMS containing links to update PAN or KYC credentials."',
    manipulationTactics: [
      { id: 't4', name: 'Urgency Pressure', intensity: 'HIGH', description: 'Setting a 24-hour deadline before account freeze.' },
      { id: 't5', name: 'Credential Harvesting', intensity: 'HIGH', description: 'Redirecting to a cloned phishing site to steal NetBanking logins.' },
    ],
  },
  {
    category: 'ELECTRICITY_DISCONNECTION',
    keywords: ['electricity', 'power', 'discom', 'bescom', 'pgvcl', 'msedcl', 'tata power', '9:30 pm', 'bill unpaid', 'officer number', 'light cut'],
    severity: 'HIGH',
    title: 'Electricity Power Cut Discom Fraud',
    explanation: 'Scammers send bulk SMS from personal 10-digit mobile numbers claiming electricity will be disconnected at 9:30 PM tonight due to unpaid bills.',
    immediateAction: 'Do not call the personal phone number mentioned in the SMS. Discoms never use personal numbers for disconnection notices.',
    stepByStepPlaybook: [
      'Do not call the mobile number listed in the text.',
      'Check your genuine electricity bill in Google Pay / Paytm / Tata Power portal.',
      'Never download AnyDesk or TeamViewer on your phone.',
    ],
    officialSourceWarning: 'Ministry of Power: "Power discoms send automated alerts from registered 6-character sender IDs (e.g. BESCOM), not 10-digit mobile numbers."',
    manipulationTactics: [
      { id: 't6', name: 'Panic Engineering', intensity: 'HIGH', description: 'Threatening nighttime power loss to trigger rushed payments.' },
    ],
  },
  {
    category: 'FAMILY_EMERGENCY_KIDNAP',
    keywords: ['accident', 'hospital', 'sobbing', 'police station', 'bail', 'drug case', 'college', 'hostel', 'son', 'daughter', 'papa bachao'],
    severity: 'CRITICAL',
    title: 'Family Distress / AI Voice Clone Extortion',
    explanation: 'Scammers claim your child or relative is in jail, hospital, or custody, using panicked voices or sobbing sound effects to demand immediate ransom.',
    immediateAction: 'Stay calm. Call your family member directly on their saved phone number before transferring any funds.',
    stepByStepPlaybook: [
      'Call your family member directly on their primary phone number.',
      'If unreachable, call their hostel warden, office colleague, or roommate.',
      'Do not transfer money via UPI in panic.',
      'Dial 112 if emergency assistance is required.',
    ],
    officialSourceWarning: 'Cyber Peace Foundation: "Verify distress claims with mutual contacts before sending financial assistance."',
    manipulationTactics: [
      { id: 't7', name: 'Emotional Exploitation', intensity: 'EXTREME', description: 'Triggering parental fear and distress.' },
    ],
  },
];

const ML_API_BASE_URL = process.env.ML_API_BASE_URL || 'https://8000-gpu-t4-s-kkb-ass1c0-1y5i2rsva4dac-c.asia-southeast1-0.prod.colab.dev';
const USE_ML_MODEL = process.env.USE_ML_MODEL !== 'false';

function heuristicAnalyzeTextMessage(text) {
  const content = text.trim();
  const lower = content.toLowerCase();

  // 1. Language & Script Detection
  const hasDevanagari = /[\u0900-\u097F]/.test(content);
  const hasGujarati = /[\u0A80-\u0AFF]/.test(content);
  const hasHinglish = /(aapka|kijiye|hoga|karein|turant|bhai|paisa|nahi|hai|pe)/i.test(content);
  const hasGujlish = /(tamaru|aaje|karo|paisa|che|nathi|tatkalik)/i.test(content);

  const detectedLanguages = [];
  if (hasDevanagari) detectedLanguages.push({ name: 'Hindi (Devanagari)', percentage: 65, scriptType: 'Native' });
  if (hasGujarati) detectedLanguages.push({ name: 'Gujarati', percentage: 60, scriptType: 'Native' });
  if (hasHinglish) detectedLanguages.push({ name: 'Hinglish', percentage: 75, scriptType: 'Romanized' });
  if (hasGujlish) detectedLanguages.push({ name: 'Gujlish', percentage: 70, scriptType: 'Romanized' });
  if (detectedLanguages.length === 0) detectedLanguages.push({ name: 'English', percentage: 95, scriptType: 'Latin' });

  // 2. Pattern Matching
  let matchedPattern = null;
  let matchScore = 0;

  for (const pattern of SCAM_PATTERNS) {
    let hits = 0;
    for (const kw of pattern.keywords) {
      if (lower.includes(kw)) hits++;
    }
    if (hits > 0 && hits > matchScore) {
      matchScore = hits;
      matchedPattern = pattern;
    }
  }

  // Calculate Calibrated Risk Score
  let riskScore = 15;
  let riskLevel = 'LOW';
  let isScam = false;

  if (matchedPattern) {
    isScam = true;
    if (matchedPattern.severity === 'CRITICAL') {
      riskScore = Math.min(98, 85 + matchScore * 4);
      riskLevel = 'CRITICAL';
    } else if (matchedPattern.severity === 'HIGH') {
      riskScore = Math.min(84, 70 + matchScore * 3);
      riskLevel = 'HIGH';
    } else {
      riskScore = 55;
      riskLevel = 'SUSPICIOUS';
    }
  } else if (lower.includes('otp') || lower.includes('win') || lower.includes('prize') || lower.includes('lottery') || lower.includes('urgent')) {
    riskScore = 58;
    riskLevel = 'SUSPICIOUS';
    isScam = true;
  }

  const category = matchedPattern ? matchedPattern.title || matchedPattern.category : isScam ? 'Suspicious Solicitation' : 'Safe Communication';
  const explanation = matchedPattern ? matchedPattern.explanation : isScam ? 'SurakshaNLP detected suspicious urgency and reward keywords.' : 'No harmful threat or psychological coercion triggers identified in this message.';
  const immediateAction = matchedPattern ? matchedPattern.immediateAction : isScam ? 'Verify the sender identity before replying or clicking.' : 'This message appears safe. Proceed normally.';
  const playbook = matchedPattern ? matchedPattern.stepByStepPlaybook : ['Verify sender identity.', 'Never share one-time passwords (OTP).'];
  const tactics = matchedPattern ? matchedPattern.manipulationTactics : [];

  return {
    riskLevel,
    riskScore,
    isScam,
    scamCategory: category,
    detectedLanguages,
    indicators: matchedPattern ? matchedPattern.keywords.filter((kw) => lower.includes(kw)) : [],
    manipulationTactics: tactics,
    explanation,
    immediateAction,
    stepByStepPlaybook: playbook,
    officialSourceWarning: matchedPattern ? matchedPattern.officialSourceWarning : null,
    source: 'offline_heuristic',
    modelVersion: 'SurakshaNLP-Heuristic-v2.0',
  };
}

async function analyzeTextMessage(text) {
  if (USE_ML_MODEL) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const response = await fetch(`${ML_API_BASE_URL}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const mlData = await response.json();
        const heuristic = heuristicAnalyzeTextMessage(text);
        const riskLevel = mlData.risk_level || heuristic.riskLevel;
        const riskScore = Math.round(Number(mlData.confidence_score) || (riskLevel === 'HIGH' ? 92 : heuristic.riskScore));

        return {
          ...heuristic,
          riskLevel,
          riskScore,
          isScam: riskLevel !== 'SAFE',
          source: 'ml_model',
          modelVersion: mlData.model_version || 'SurakshaNLP-MuRIL-v1.0',
        };
      }
    } catch (e) {
      // Automatic fallback to heuristic
    }
  }

  return heuristicAnalyzeTextMessage(text);
}

module.exports = {
  analyzeTextMessage,
  heuristicAnalyzeTextMessage,
};

