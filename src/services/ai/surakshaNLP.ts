import { AnalysisResult, RiskLevel, ScanType, AnalysisReason } from '../../types/security';
import { detectLanguages } from './languageDetector';
import { evaluateManipulationTactics } from './socialEngineering';
import { SCAM_RULES } from '../../constants/threatPatterns';

export async function analyzeWithSurakshaNLP(
  input: string,
  type: ScanType = 'TEXT',
  metadata?: { urlDomain?: string; callerNumber?: string }
): Promise<AnalysisResult> {
  const cleanInput = input.trim();
  const detectedLanguages = detectLanguages(cleanInput);
  const tactics = evaluateManipulationTactics(cleanInput);

  // Emoji-only or short harmless greetings with emojis must always remain SAFE
  const strippedText = cleanInput
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, '')
    .replace(/[\s!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~।॥]+/g, ' ')
    .trim();
  const hasLinkOrApk = /(https?:\/\/|bit\.ly|tinyurl|\.apk|click\s*here)/i.test(cleanInput);
  const isBenignGreeting =
    !hasLinkOrApk &&
    tactics.length === 0 &&
    strippedText.length <= 40 &&
    /^(hi|hii+|hello|hey|namaste|good\s*(morning|afternoon|evening|night)|gm|gn|ok|okay|thanks|thank\s*you|shukriya|dhanyawad|welcome|bye|see\s*you|take\s*care|tc|lol|haha+|nice|awesome|great|congrats|happy\s*birthday|love\s*you|miss\s*you|kaha\s*ho|theek\s*hai|haan|nahi)$/i.test(
      strippedText
    );

  if ((!strippedText && !hasLinkOrApk) || isBenignGreeting) {
    return {
      id: `scan-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type,
      inputContent: cleanInput,
      riskScore: 2,
      riskLevel: 'SAFE',
      scamCategory: 'Personal Communication',
      categoryDescription: 'Ordinary greeting or emoji-only message with no scam cues.',
      isScam: false,
      detectedLanguages,
      manipulationTactics: [],
      reasons: [],
      officialHelpline: 'National Cyber Helpline: 1930',
      immediateAction: 'No action needed. Content appears safe.',
      stepByStepPlaybook: [],
      safeToRespond: true,
      source: 'offline_heuristic',
      modelVersion: 'SurakshaNLP-Heuristic-v2.1',
    };
  }

  let matchedCategory = 'General Communication';
  let categoryDescription = 'No immediate scam patterns detected in content structure.';
  let baseScore = 15;
  let isScam = false;
  const reasons: AnalysisReason[] = [];
  let impersonatedEntity: string | undefined;
  let officialSourceWarning: string | undefined;
  let officialHelpline: string | undefined = 'National Cyber Helpline: 1930';

  // Check against our specialized rule vectors
  for (const rule of SCAM_RULES) {
    const isMatched = rule.patterns.some((pattern) => pattern.test(cleanInput));
    if (isMatched) {
      if (rule.weight > baseScore) {
        baseScore = rule.weight;
        matchedCategory = rule.category;
        reasons.push(...rule.reasons.map((r, i) => ({ ...r, id: `reason-${rule.category}-${i}` })));
      }
    }
  }

  // Factor in manipulation tactics intensity
  const extremeTactics = tactics.filter((t) => t.intensity === 'EXTREME');
  const highTactics = tactics.filter((t) => t.intensity === 'HIGH');

  let riskScore = baseScore;
  if (extremeTactics.length >= 2) {
    riskScore = Math.max(riskScore, 96);
  } else if (extremeTactics.length === 1 && highTactics.length >= 1) {
    riskScore = Math.max(riskScore, 92);
  } else if (highTactics.length >= 2) {
    riskScore = Math.max(riskScore, 85);
  }

  // Safe checks: Legitimate OTP or regular greeting/delivery
  if (/do\s*not\s*share\s*(this\s*)?otp/i.test(cleanInput) && !/click\s*here|link|http|apk/i.test(cleanInput)) {
    riskScore = 8;
    matchedCategory = 'Legitimate Transaction / OTP';
    categoryDescription = 'Standard banking notification containing official anti-phishing guidelines.';
  } else if (/\b(swiggy|zomato|amazon\s*delivery|flipkart\s*order|irctc\s*pnr|uber\s*trip|ola\s*ride)\b/i.test(cleanInput) && tactics.length === 0) {
    riskScore = 6;
    matchedCategory = 'Legitimate Service Update';
    categoryDescription = 'Standard delivery or booking notification with no deceptive triggers.';
  } else if (/^(hello|hi|good\s*morning|good\s*evening|meeting\s*at|dinner|kaha\s*ho)/i.test(cleanInput) && tactics.length === 0 && riskScore < 40) {
    riskScore = 5;
    matchedCategory = 'Personal Communication';
    categoryDescription = 'Normal everyday conversation with no deceptive cues.';
  }

  // Determine Risk Level
  let riskLevel: RiskLevel = 'SAFE';
  if (riskScore >= 85) {
    riskLevel = 'CRITICAL';
    isScam = true;
  } else if (riskScore >= 70) {
    riskLevel = 'HIGH';
    isScam = true;
  } else if (riskScore >= 40) {
    riskLevel = 'SUSPICIOUS';
    isScam = true;
  } else if (riskScore >= 20) {
    riskLevel = 'LOW';
  }

  // Impersonated Entity Detection
  if (/sbi|yono/i.test(cleanInput)) {
    impersonatedEntity = 'State Bank of India (SBI)';
    officialSourceWarning = 'Official SBI banking portal is only onlinesbi.sbi. Never open unverified .site / .xyz URLs.';
  } else if (/cbi|police|dcp|narcotics/i.test(cleanInput)) {
    impersonatedEntity = 'Indian Law Enforcement / Cyber Police';
    officialSourceWarning = 'Police agencies do not interrogate citizens or order Digital Arrests over WhatsApp/Skype.';
  } else if (/pgvcl|dgvcl|torrent\s*power|electricity/i.test(cleanInput)) {
    impersonatedEntity = 'Electricity Distribution Utility';
    officialSourceWarning = 'Power companies never demand payment to personal 10-digit mobile numbers.';
  } else if (/fedex|dhl|courier|customs|parcel|trai/i.test(cleanInput)) {
    impersonatedEntity = 'Courier / Customs / TRAI';
    officialSourceWarning = 'Customs and TRAI do not settle investigations via instant money transfers.';
  } else if (/lottery|kbc|prize/i.test(cleanInput)) {
    impersonatedEntity = 'Lottery / KBC Prize Impersonation';
    officialSourceWarning = 'Legitimate lotteries never ask for processing or registration fees via UPI.';
  }

  // Immediate Action Playbook
  let immediateAction = 'No action needed. Content appears safe.';
  const stepByStepPlaybook: string[] = [];

  if (riskLevel === 'CRITICAL' || riskLevel === 'HIGH') {
    if (/arrest|police|cbi/i.test(matchedCategory)) {
      immediateAction = 'DO NOT SEND MONEY. Hang up the call immediately. This is a Digital Arrest scam.';
      stepByStepPlaybook.push('Disconnect the video or voice call immediately.');
      stepByStepPlaybook.push('Do NOT transfer any security deposit or clearance fees.');
      stepByStepPlaybook.push('Block the contact on WhatsApp/Phone.');
      stepByStepPlaybook.push('Report the incident to the National Cyber Helpline 1930 or cybercrime.gov.in.');
    } else if (/kyc|bank/i.test(matchedCategory)) {
      immediateAction = 'Do NOT click any link. Do NOT install any APK file or share OTPs.';
      stepByStepPlaybook.push('Ignore the urgent SMS/WhatsApp account block threat.');
      stepByStepPlaybook.push('If an APK was downloaded, turn on Airplane mode and uninstall it.');
      stepByStepPlaybook.push('Check your actual account status directly inside the official banking app.');
      stepByStepPlaybook.push('Never forward or share confidential OTPs or UPI PINs.');
    } else if (/electricity/i.test(matchedCategory)) {
      immediateAction = 'Do NOT call the personal phone number. Your power will NOT be disconnected.';
      stepByStepPlaybook.push('Do not call back or install AnyDesk / TeamViewer.');
      stepByStepPlaybook.push('Check your genuine electricity bill in your provider portal or Google Pay / PhonePe.');
    } else if (/family|kidnap/i.test(matchedCategory)) {
      immediateAction = 'PAUSE. Call your family member directly on their known saved phone number.';
      stepByStepPlaybook.push('Do not send any ransom or doctor fees under pressure.');
      stepByStepPlaybook.push('Directly dial your child / family member on their personal mobile.');
      stepByStepPlaybook.push('If unreachable, contact their college hostel warden, friend, or roommate.');
    } else if (/courier|customs|trai/i.test(matchedCategory)) {
      immediateAction = 'Do NOT transfer customs or clearance money. Hang up immediately.';
      stepByStepPlaybook.push('Customs and TRAI never settle cases via UPI or Skype.');
      stepByStepPlaybook.push('Do not share Aadhaar or PAN numbers with unknown callers.');
      stepByStepPlaybook.push('Report the incident at 1930 or cybercrime.gov.in.');
    } else if (/lottery|prize|task|job|crypto/i.test(matchedCategory)) {
      immediateAction = 'Do NOT pay any registration, tax, or prepaid task deposit.';
      stepByStepPlaybook.push('Never pay money to unlock lottery winnings or part-time task salaries.');
      stepByStepPlaybook.push('Exit the WhatsApp/Telegram group and block the sender.');
    } else {
      immediateAction = 'Suspicious activity detected. Refrain from transferring funds or providing credentials.';
      stepByStepPlaybook.push('Do not engage with the sender.');
      stepByStepPlaybook.push('Verify the claim independently through verified public directories.');
    }
  } else if (riskLevel === 'SUSPICIOUS') {
    immediateAction = 'Exercise caution. Verify the sender identity before taking any requested action.';
    stepByStepPlaybook.push('Check if the sender is using a personal mobile number.');
    stepByStepPlaybook.push('Never share banking OTPs, card details, or click shortened URLs.');
  }

  // Ensure there is at least one clear reason
  if (reasons.length === 0) {
    if (riskLevel === 'SAFE') {
      reasons.push({
        id: 'reason-safe-1',
        title: 'No Malicious Identifiers Found',
        description: 'Text does not request sensitive financial credentials, urge panic, or contain deceptive URLs.',
        severity: 'INFO',
        indicatorType: 'FINANCIAL'
      });
    } else {
      reasons.push({
        id: 'reason-susp-1',
        title: 'Unusual Communication Pattern',
        description: 'Contains patterns that match social engineering techniques used in deceptive solicitations.',
        severity: 'WARNING',
        indicatorType: 'URGENCY'
      });
    }
  }

  return {
    id: `scan-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    type,
    inputContent: cleanInput,
    riskScore,
    riskLevel,
    scamCategory: matchedCategory,
    categoryDescription,
    isScam,
    detectedLanguages,
    manipulationTactics: tactics,
    reasons,
    impersonatedEntity,
    officialSourceWarning,
    officialHelpline,
    immediateAction,
    stepByStepPlaybook,
    safeToRespond: riskLevel === 'SAFE',
    source: 'offline_heuristic',
    modelVersion: 'SurakshaNLP-Heuristic-v2.0'
  };
}

export const heuristicScan = analyzeWithSurakshaNLP;

