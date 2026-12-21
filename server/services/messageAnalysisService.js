// SurakshaNLP™ Backend Message Analysis Engine
// Analyzes Hindi (Devanagari), Hinglish, Gujarati, Gujlish, Bengali, Tamil, and English text

const SCAM_PATTERNS = [
  {
    category: 'DIGITAL_ARREST',
    weight: 95,
    keywords: [
      'digital arrest', 'cbi', 'cyber crime branch', 'narcotics', 'dcp', 'police officer',
      'cyber police', 'delhi police', 'mumbai police', 'police department', 'police se bol raha',
      'thana se', 'skype', 'arrest', 'warrant', 'court', 'parliament', 'contraband', 'ed office',
      'call disconnect mat', 'video call par', 'kisi ko mat batana'
    ],
    severity: 'CRITICAL',
    title: 'Digital Arrest / Police Extortion',
    explanation: 'Scammer poses as a Police, CBI, or Narcotics Bureau officer using video calls. Real Indian law enforcement never conducts video trials or demands security deposits.',
    immediateAction: 'Disconnect the call immediately. You cannot be arrested virtually over a smartphone. Dial 1930 Cyber Helpline.',
    stepByStepPlaybook: [
      'Hang up the call immediately and block the scammer VoIP number.',
      'Do NOT transfer any "verification security deposit" or clearance amount.',
      'Check in with your family members to prevent panic.',
      'Report the caller on the National Cyber Fraud Helpline by calling 1930.',
    ],
    officialSourceWarning: 'Indian Cyber Crime Coordination Centre (I4C) Advisory: "No police officer or judge can issue digital arrests or demand money via video calls."',
  },
  {
    category: 'BANK_KYC_EXPIRY',
    weight: 90,
    keywords: [
      'sbi', 'hdfc', 'icici', 'pnb', 'axis', 'yono', 'kyc', 'kyc expire', 'pan card', 'aadhaar',
      'blocked today', 'account block', 'account bandh', 'account suspended', 'sim deactivate',
      'sim band', 'sim block', 'otp bataiye', 'otp bataye', 'otp share', 'otp dijiye', 'details share',
      'update kyc', 'deactivated', 'netbanking expired', 'aaj block', 'turant kyc',
      '.apk', 'sbi-kyc', 'tamara kyc', 'તમારું', 'બંધ થઈ',
      'बैंक खाता', 'बंद हो जाएगा', 'तुरंत', 'अपडेट', 'ব্যাংক অ্যাকাউন্ট', 'ব্লক হয়ে যাবে', 'আপডেট',
      'வங்கி கணக்கு', 'முடக்கப்படும்', 'புதுப்பிக்கவும்'
    ],
    severity: 'CRITICAL',
    title: 'Bank KYC & Account Block',
    explanation: 'Fake urgency alert claiming your bank account or debit card will be suspended unless you update KYC via an unofficial link or APK.',
    immediateAction: 'Do NOT open the link, install any APK, or enter your NetBanking password/OTP.',
    stepByStepPlaybook: [
      'Do NOT tap the link or download any .APK application.',
      'Never enter your username, password, OTP, or debit card CVV.',
      'Check your true account status inside your official bank app (YONO SBI, HDFC Mobile, etc.).',
      'Forward the SMS to 1909 (TRAI Spam reporting) or call 1930.',
    ],
    officialSourceWarning: 'RBI Mandate: "Banks never send SMS containing links to update PAN or KYC credentials."',
  },
  {
    category: 'ELECTRICITY_DISCONNECTION',
    weight: 85,
    keywords: [
      'electricity', 'power cut', 'discom', 'bescom', 'pgvcl', 'dgvcl', 'msedcl',
      'tata power', '9:30 pm', 'bill unpaid', 'officer number', 'light cut', 'bijli', 'વીજળી'
    ],
    severity: 'HIGH',
    title: 'Electricity Utility Fraud',
    explanation: 'Scammers send messages from personal 10-digit mobile numbers claiming electricity will be disconnected tonight due to unpaid bills.',
    immediateAction: 'Do not call the personal phone number listed in the message. Power will not be cut.',
    stepByStepPlaybook: [
      'Do not call the mobile number listed in the text.',
      'Check your genuine electricity bill in Google Pay / Paytm / official DISCOM portal.',
      'Never download AnyDesk or TeamViewer on your phone.',
    ],
    officialSourceWarning: 'Ministry of Power: "Power discoms never send disconnection threats from personal 10-digit mobile numbers."',
  },
  {
    category: 'FAMILY_EMERGENCY_KIDNAP',
    weight: 92,
    keywords: [
      'bete ko arrest', 'son arrested', 'daughter arrested', 'accident', 'hospital',
      'sobbing', 'police station', 'bail money', 'police custody', 'hostel', 'papa bachao', 'બચાવો',
      'son has met with', 'urgent hospital'
    ],
    severity: 'CRITICAL',
    title: 'Family Emotional Extortion',
    explanation: 'Scammers claim your child or relative is in jail or hospitalized, using panic to demand immediate UPI ransom.',
    immediateAction: 'Stay calm. Call your family member directly on their saved phone number before transferring any funds.',
    stepByStepPlaybook: [
      'Call your family member directly on their primary phone number.',
      'If unreachable, call their hostel warden, office colleague, or roommate.',
      'Do not transfer money via UPI in panic.',
      'Dial 112 if emergency assistance is required.',
    ],
    officialSourceWarning: 'Cyber Peace Foundation: "Verify distress claims with mutual contacts before sending financial assistance."',
  },
  {
    category: 'COURIER_CUSTOMS_SEIZURE',
    weight: 80,
    keywords: [
      'fedex', 'dhl', 'courier', 'parcel', 'customs', 'taiwan', 'illegal drugs',
      'seized', 'sim block', 'trai', 'trai disconnection', 'passport seized'
    ],
    severity: 'HIGH',
    title: 'Courier / Customs Seizure',
    explanation: 'Fraudulent notice claiming an international parcel containing drugs or illegal documents was seized in your name.',
    immediateAction: 'Do not engage or transfer customs settlement money. Hang up and verify independently.',
    stepByStepPlaybook: [
      'Recognize that TRAI and Customs do not settle criminal cases via UPI/bank transfer.',
      'Do not share Aadhaar, PAN, or bank details with the caller.',
      'Report the number to 1930 or chakshu.sancharsaathi.gov.in.',
    ],
    officialSourceWarning: 'TRAI & Customs Advisory: "Government agencies never demand instant payment to clear seized parcels."',
  },
  {
    category: 'LOTTERY_PRIZE_FRAUD',
    weight: 75,
    keywords: [
      'kbc', 'lottery', 'prize winner', 'won crore', 'won lakh', 'jackpot',
      'lucky draw', 'claim prize', 'processing fee', 'registration fee', 'inaam'
    ],
    severity: 'HIGH',
    title: 'Lottery & Prize Advance-Fee Fraud',
    explanation: 'Fake lottery or game-show prize designed to trick victims into paying upfront tax or processing fees.',
    immediateAction: 'Do NOT pay any registration or tax fee to claim a prize.',
    stepByStepPlaybook: [
      'Legitimate lotteries never ask winners to pay upfront fees via UPI or gift cards.',
      'Never share bank account details or OTPs to "receive" prize money.',
      'Block and report the sender.',
    ],
    officialSourceWarning: 'RBI Be(A)Ware Advisory: "Advance-fee lottery messages are fraudulent."',
  },
  {
    category: 'TASK_BASED_FRAUD',
    weight: 75,
    keywords: [
      'earn daily', 'youtube like', 'like youtube', 'hotel review', 'part time job',
      'work from home', 'telegram task', 'prepaid task', 'rate 5 star'
    ],
    severity: 'HIGH',
    title: 'Task-Based Work Fraud',
    explanation: 'Lures victims with easy money for liking videos or writing reviews, then steals money via escalating prepaid deposits.',
    immediateAction: 'Stop engaging immediately. Do not deposit money to unlock "task commissions".',
    stepByStepPlaybook: [
      'Never pay money to receive salary or task payouts.',
      'Exit suspicious Telegram task groups immediately.',
      'Report UPI handles used for prepaid tasks on 1930.',
    ],
    officialSourceWarning: 'I4C Advisory: "Part-time Telegram/WhatsApp task offers requiring deposits are organized fraud."',
  },
  {
    category: 'JOB_INVESTMENT_DECEPTION',
    weight: 78,
    keywords: [
      'guaranteed return', 'trading bot', 'crypto bonus', 'double your money',
      'vip trading', 'vip stock', 'ipo allotment guarantee', 'job offer fee',
      'guaranteed job', 'security deposit job', 'loan processing fee', 'instant loan fee'
    ],
    severity: 'HIGH',
    title: 'Job / Loan / Investment Deception',
    explanation: 'Promises unrealistic guaranteed trading profits or requires upfront fees for guaranteed job placement or loans.',
    immediateAction: 'Do not invest through unverified Telegram/WhatsApp groups or pay job/loan processing fees.',
    stepByStepPlaybook: [
      'Verify stock/crypto platforms on SEBI registered entity directories.',
      'Legitimate employers and RBI-registered lenders never ask candidates to pay upfront registration or processing deposits.',
      'Report suspicious investment handles to 1930.',
    ],
    officialSourceWarning: 'SEBI / RBI Advisory: "Beware of unregistered investment groups or instant loan offers demanding upfront fees."',
  },
  {
    category: 'REMOTE_ACCESS_CONTROL',
    weight: 92,
    keywords: [
      'anydesk', 'teamviewer', 'quicksupport', 'rustdesk', 'screen share',
      'access de dijiye', 'remote access', 'customer care helpline', '9 digit code'
    ],
    severity: 'CRITICAL',
    title: 'Remote Access / Screen-Share Scam',
    explanation: 'Fraudster asks you to install AnyDesk, TeamViewer, or QuickSupport to remotely view OTPs and control banking apps.',
    immediateAction: 'Do NOT install or share any remote-access code. Disconnect immediately.',
    stepByStepPlaybook: [
      'Legitimate banks and customer care NEVER ask you to install screen-sharing apps.',
      'If already installed, switch ON Airplane Mode immediately and uninstall the remote-access app.',
      'Call 1930 if any unauthorized transaction occurred.',
    ],
    officialSourceWarning: 'RBI & NPCI Advisory: "Never install screen-sharing apps on the instruction of unknown callers."',
  },
  {
    category: 'QR_PAYMENT_MANIPULATION',
    weight: 88,
    keywords: [
      'qr code scan karo', 'scan qr', 'payment receive ho jayegi', 'receive money qr',
      'upi pin dalo paise', 'pin enter karo paise', 'olx payment qr', 'refund qr'
    ],
    severity: 'HIGH',
    title: 'QR Code / UPI Collect Manipulation',
    explanation: 'Scammer tricks victims into scanning a payment QR or entering a UPI PIN claiming it is needed to receive money or a refund.',
    immediateAction: 'STOP. Scanning a QR code or entering a UPI PIN ONLY sends money — it NEVER receives money.',
    stepByStepPlaybook: [
      'Do NOT scan the QR code or enter your UPI PIN.',
      'Never accept unknown UPI collect requests to receive refunds or OLX payments.',
      'Report fraudulent UPI handles on 1930.',
    ],
    officialSourceWarning: 'NPCI UPI Safety Mandate: "UPI PIN is required ONLY for sending money, never for receiving funds."',
  },
];

function detectLanguages(content) {
  const clean = content.trim();
  const devanagari = (clean.match(/[\u0900-\u0963\u0966-\u097F]/g) || []).length;
  const gujarati = (clean.match(/[\u0A80-\u0AFF]/g) || []).length;
  const bengali = (clean.match(/[\u0980-\u09FF]/g) || []).length;
  const tamil = (clean.match(/[\u0B80-\u0BFF]/g) || []).length;
  const totalChars = clean.replace(/\s+/g, '').length || 1;

  const hinglishMatches = (clean.match(/\b(aapka|aapke|kijiye|hoga|karein|turant|bhai|paisa|paise|nahi|hai|pe|mein|karo|bandh|mat|karna|aaj)\b/gi) || []).length;
  const gujlishMatches = (clean.match(/\b(tamaru|tamara|aaje|karo|paisa|chhe|nathi|tatkalik|tarat|bandh|thase)\b/gi) || []).length;
  const tanglishMatches = (clean.match(/\b(unga|ungada|aagidum|sollunga|panunga|irukku|illa|kudunga|pannu)\b/gi) || []).length;

  const langs = [];
  if (devanagari > 0) langs.push({ name: 'Hindi (Devanagari)', code: 'hi', percentage: Math.min(100, Math.round((devanagari / totalChars) * 100)), scriptType: 'Devanagari' });
  if (gujarati > 0) langs.push({ name: 'Gujarati', code: 'gu', percentage: Math.min(100, Math.round((gujarati / totalChars) * 100)), scriptType: 'Gujarati' });
  if (bengali > 0) langs.push({ name: 'Bengali', code: 'bn', percentage: Math.min(100, Math.round((bengali / totalChars) * 100)), scriptType: 'Bengali' });
  if (tamil > 0) langs.push({ name: 'Tamil', code: 'ta', percentage: Math.min(100, Math.round((tamil / totalChars) * 100)), scriptType: 'Tamil' });
  if (hinglishMatches > 0) langs.push({ name: 'Hinglish', code: 'hi-Latn', percentage: Math.min(80, 25 + hinglishMatches * 15), scriptType: 'Latin (Hinglish/Romanized)' });
  if (gujlishMatches > 0) langs.push({ name: 'Gujlish', code: 'gu-Latn', percentage: Math.min(80, 25 + gujlishMatches * 15), scriptType: 'Latin (Hinglish/Romanized)' });
  if (tanglishMatches > 0) langs.push({ name: 'Tanglish', code: 'ta-Latn', percentage: Math.min(80, 25 + tanglishMatches * 15), scriptType: 'Latin (Hinglish/Romanized)' });

  if (langs.length === 0) {
    langs.push({ name: 'English', code: 'en', percentage: 100, scriptType: 'Latin (Hinglish/Romanized)' });
  }
  return langs;
}

function detectManipulationTactics(lower) {
  const tactics = [];
  if (/(block|suspend|freeze|arrest|custody|warrant|hospital|accident|raid|bandh)/i.test(lower)) {
    tactics.push({ id: 'tactic-fear', name: 'Fear & Threat Imposition', intensity: /arrest|warrant|accident/i.test(lower) ? 'EXTREME' : 'HIGH', description: 'Uses threats of legal arrest, financial loss, or account suspension to induce immediate panic.' });
  }
  if (/(turant|immediately|urgent|aaj\s*hi|aaje|tarat|9:?30\s*pm|within\s*24\s*hours|expire|act\s*now|block\s*today|bandh\s*ho\s*jayega|তুরন্ত|तुरंत|તાત્કાલિક|உடனே)/i.test(lower)) {
    tactics.push({ id: 'tactic-urgency', name: 'Artificial Time Pressure', intensity: 'HIGH', description: 'Manufactures an urgent deadline so the victim cannot verify information with official sources.' });
  }
  if (/(cbi|police|dcp|inspector|trai|rbi|customs|narcotics|officer|adhikari|sebi|discom|ব্যাংক|வங்கி|बैंक)/i.test(lower)) {
    tactics.push({ id: 'tactic-authority', name: 'Fake Authority Impersonation', intensity: /cbi|police|dcp|customs|rbi/i.test(lower) ? 'EXTREME' : 'HIGH', description: 'Pretends to be a government, bank, or law enforcement official.' });
  }
  if (/(call\s*disconnect\s*mat|don'?t\s*hang\s*up|kisi\s*ko\s*mat\s*batana|stay\s*on\s*call|do\s*not\s*disconnect|secret)/i.test(lower)) {
    tactics.push({ id: 'tactic-isolation', name: 'Victim Isolation & Coercion', intensity: 'EXTREME', description: 'Orders victim to remain isolated and avoid consulting family or advisors.' });
  }
  if (/(bete\s*ko|daughter|son|bacche|family|hospitalized|bachao|bail)/i.test(lower)) {
    tactics.push({ id: 'tactic-emotion', name: 'Family Emotional Distress', intensity: 'EXTREME', description: 'Exploits parental protective instincts by faking harm to a family member.' });
  }
  if (/(won|lakh|crore|prize|lottery|kbc|reward|earn\s*₹?\d+\s*daily|guaranteed\s*return|free\s*gift)/i.test(lower)) {
    tactics.push({ id: 'tactic-greed', name: 'Lure of Easy Money / Prize', intensity: 'MEDIUM', description: 'Entices victim with fake lottery winnings or effortless daily task income.' });
  }
  if (/(otp|pin|password|cvv|anydesk|teamviewer|quicksupport|apk|remote\s*access)/i.test(lower) && !/do\s*not\s*share/i.test(lower)) {
    tactics.push({ id: 'tactic-credential', name: 'Credential / OTP Solicitation', intensity: 'EXTREME', description: 'Attempts to extract OTPs, banking PINs, or install remote-access software.' });
  }
  return tactics;
}

function extractEntities(text) {
  const urls = text.match(/https?:\/\/[^\s]+|bit\.ly\/[^\s]+|tinyurl\.com\/[^\s]+/gi) || [];
  const phoneNumbers = text.match(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g) || [];
  const upiIds = text.match(/[a-zA-Z0-9._-]+@[a-zA-Z0-9]+/g) || [];
  return {
    urls: [...new Set(urls)],
    phoneNumbers: [...new Set(phoneNumbers)],
    upiIds: [...new Set(upiIds)],
  };
}

const ML_API_BASE_URL = process.env.ML_API_BASE_URL || '';
const USE_ML_MODEL = process.env.USE_ML_MODEL === 'true' && Boolean(ML_API_BASE_URL);

function heuristicAnalyzeTextMessage(text) {
  const content = (text || '').trim();
  const lower = content.toLowerCase();

  const detectedLanguages = detectLanguages(content);
  const tactics = detectManipulationTactics(lower);
  const detectedEntities = extractEntities(content);

  // Guard: Emoji-only, punctuation-only, or short harmless greetings with emojis
  // must never be flagged as suspicious on their own.
  const withoutEmojisAndPunct = content
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D]/gu, '')
    .replace(/[\s!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~।॥]+/g, ' ')
    .trim();
  const hasAnyLinkOrNumber =
    detectedEntities.urls.length > 0 ||
    detectedEntities.phoneNumbers.length > 0 ||
    detectedEntities.upiIds.length > 0 ||
    /(http|bit\.ly|tinyurl|\.apk|click\s*here)/i.test(content);
  const isHarmlessGreeting =
    !hasAnyLinkOrNumber &&
    tactics.length === 0 &&
    withoutEmojisAndPunct.length <= 40 &&
    /^(hi|hii+|hello|hey|namaste|good\s*(morning|afternoon|evening|night)|gm|gn|ok|okay|thanks|thank\s*you|shukriya|dhanyawad|welcome|bye|see\s*you|take\s*care|tc|lol|haha+|nice|awesome|great|congrats|happy\s*birthday|hb|love\s*you|miss\s*you|kaha\s*ho|theek\s*hai|haan|ha|nahi|chal\s*bye|aaj\s*milte\s*hain)$/i.test(
      withoutEmojisAndPunct
    );

  if ((!withoutEmojisAndPunct && !hasAnyLinkOrNumber) || isHarmlessGreeting) {
    return {
      riskLevel: 'SAFE',
      riskScore: 2,
      isScam: false,
      scamCategory: 'Personal Communication',
      detectedLanguages,
      detectedEntities,
      indicators: [],
      manipulationTactics: [],
      explanation: 'Ordinary greeting or emoji-only message with no scam indicators or suspicious links.',
      immediateAction: 'No action needed. Content appears safe.',
      stepByStepPlaybook: [],
      officialSourceWarning: null,
      source: 'offline_heuristic',
      modelVersion: 'SurakshaNLP-Heuristic-v2.1',
    };
  }

  // Anti-false-positive checks for legitimate messages
  const hasSuspiciousLink = /(http|bit\.ly|tinyurl|\.apk|click\s*here)/i.test(content);
  const isLegitOtp =
    /\botp\b/i.test(content) &&
    /(do\s*not\s*share|never\s*share|not\s*share.*anyone)/i.test(content) &&
    !hasSuspiciousLink;
  const isLegitDelivery =
    /\b(swiggy|zomato|amazon|flipkart|irctc|uber|ola|myntra)\b/i.test(content) &&
    /(order|package|delivery|delivered|pnr|trip|ride)/i.test(content) &&
    !/(customs|drugs|seized|penalty|police|arrest|otp|fee|account\s*block)/i.test(content) &&
    !hasSuspiciousLink;

  if (isLegitOtp || isLegitDelivery) {
    return {
      riskLevel: 'SAFE',
      riskScore: 8,
      isScam: false,
      scamCategory: isLegitOtp ? 'Legitimate Transaction / OTP' : 'Legitimate Service Update',
      detectedLanguages,
      detectedEntities,
      indicators: [],
      manipulationTactics: [],
      explanation: isLegitOtp
        ? 'Standard banking notification containing official anti-phishing guidelines ("Do not share OTP").'
        : 'Standard service notification with no deceptive triggers or manipulation tactics.',
      immediateAction: 'No action needed. Content appears safe.',
      stepByStepPlaybook: ['Still never share your OTP with anyone who calls asking for it.'],
      officialSourceWarning: null,
      source: 'offline_heuristic',
      modelVersion: 'SurakshaNLP-Heuristic-v2.0',
    };
  }

  // Rule Matching across all 8 scam categories
  let matchedPattern = null;
  let bestScore = 0;
  let matchedKeywords = [];

  for (const pattern of SCAM_PATTERNS) {
    const hits = pattern.keywords.filter((kw) => lower.includes(kw));
    if (hits.length > 0) {
      const score = pattern.weight + hits.length * 10;
      if (score > bestScore) {
        bestScore = score;
        matchedPattern = pattern;
        matchedKeywords = hits;
      }
    }
  }

  let riskScore = matchedPattern ? Math.min(98, matchedPattern.weight + Math.min(matchedKeywords.length, 3)) : 10;
  const extremeCount = tactics.filter((t) => t.intensity === 'EXTREME').length;
  const highCount = tactics.filter((t) => t.intensity === 'HIGH').length;

  if (extremeCount >= 2) riskScore = Math.max(riskScore, 96);
  else if (extremeCount === 1 && highCount >= 1) riskScore = Math.max(riskScore, 92);
  else if (highCount >= 2) riskScore = Math.max(riskScore, 85);
  else if (!matchedPattern && tactics.length >= 1) riskScore = Math.max(riskScore, 58);

  if (detectedEntities.urls.some((u) => /\.(top|xyz|site|club|buzz|icu)|bit\.ly|tinyurl/i.test(u))) {
    riskScore = Math.max(riskScore, 78);
  }

  let riskLevel = 'SAFE';
  if (riskScore >= 85) riskLevel = 'CRITICAL';
  else if (riskScore >= 70) riskLevel = 'HIGH';
  else if (riskScore >= 40) riskLevel = 'SUSPICIOUS';
  else if (riskScore >= 20) riskLevel = 'LOW';

  const isScam = riskLevel === 'CRITICAL' || riskLevel === 'HIGH' || riskLevel === 'SUSPICIOUS';
  const category = matchedPattern ? matchedPattern.title : isScam ? 'Suspicious Solicitation' : 'Safe Communication';
  const explanation = matchedPattern
    ? matchedPattern.explanation
    : isScam
      ? 'SurakshaNLP detected suspicious urgency, credential solicitation, or deceptive link indicators.'
      : 'No harmful threat or psychological coercion triggers identified in this message.';
  const immediateAction = matchedPattern
    ? matchedPattern.immediateAction
    : isScam
      ? 'Verify the sender identity through official channels before replying or clicking.'
      : 'This message appears safe. Proceed normally.';
  const playbook = matchedPattern
    ? matchedPattern.stepByStepPlaybook
    : isScam
      ? ['Verify sender identity through official directories.', 'Never share one-time passwords (OTP) or UPI PIN.']
      : ['No immediate action required.'];

  return {
    riskLevel,
    riskScore,
    isScam,
    scamCategory: category,
    detectedLanguages,
    detectedEntities,
    indicators: matchedKeywords,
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

      const response = await fetch(`${ML_API_BASE_URL.replace(/\/+$/, '')}/predict`, {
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
        const riskScore = Math.round(Number(mlData.confidence_score) || heuristic.riskScore);

        return {
          ...heuristic,
          riskLevel,
          riskScore,
          isScam: riskLevel !== 'SAFE' && riskLevel !== 'LOW',
          source: 'ml_model',
          modelVersion: mlData.model_version || 'SurakshaNLP-MuRIL-v1.0',
        };
      }
    } catch (e) {
      // Fall back honestly to heuristic
    }
  }

  return heuristicAnalyzeTextMessage(text);
}

module.exports = {
  analyzeTextMessage,
  heuristicAnalyzeTextMessage,
};
