/**
 * SURAKSHA AI Assistant — Official Product & Cyber-Safety Knowledge Base
 *
 * Used for retrieval-augmented responses so the assistant always knows
 * the real capabilities, scanners, workflows, and limits of SURAKSHA AI
 * and never invents unsupported features.
 */

const KNOWLEDGE_ENTRIES = [
  {
    id: 'about_app',
    tags: ['what is suraksha', 'how to use', 'features', 'help', 'guide', 'app', 'suraksha ai', 'kaise use', 'kya hai'],
    title: 'How to Use SURAKSHA AI',
    summary:
      'SURAKSHA AI is a multilingual cyber-fraud detection and protection app designed for India. It uses 5 main tabs: Home, Scan, Activity, Protection, and Profile.',
    steps: [
      '1. Home — View real protection status, quick scan shortcuts, and recent flagged activity.',
      '2. Scan — Manually check a Message, Link/URL, Screenshot/Image (OCR), QR Code, Audio recording, or Phone/UPI ID.',
      '3. Activity — Search and filter your past scans by type and risk level (Safe, Low, Medium, High, Critical).',
      '4. Protection — Enable or check Android Notification Access for automatic incoming SMS, WhatsApp, and Telegram screening.',
      '5. Profile — Manage settings, language (English/Hindi/Gujarati), theme, Evidence Vault, Family Circle, and account.',
    ],
  },
  {
    id: 'auto_sms',
    tags: ['sms', 'automatic', 'background', 'notification', 'whatsapp', 'telegram', 'auto scan', 'permission', 'offline'],
    title: 'Automatic Incoming SMS & Notification Protection',
    summary:
      'On Android, SURAKSHA AI screens incoming SMS, WhatsApp, and Telegram notifications on-device using Notification Access (NotificationListenerService) + an embedded quantized ONNX model and heuristic rules. It works even offline.',
    steps: [
      '1. Open the Protection tab and check whether Notification Access is granted.',
      '2. Tap to open Android Notification Access settings and enable "Suraksha AI Scam Protection".',
      '3. Standard OTP alerts with "do not share" notices and no suspicious links are filtered to reduce false alarms.',
      '4. Duplicate notifications within 60 seconds are automatically deduplicated.',
    ],
  },
  {
    id: 'qr_scams',
    tags: ['qr', 'qr code', 'scan qr', 'upi qr', 'refund qr', 'olx', 'receive money'],
    title: 'QR Code & UPI Payment Scams',
    summary:
      'Scanning a QR code or entering a UPI PIN ONLY sends money — it NEVER receives money or refunds. Fraudsters trick victims into scanning payment QRs under the excuse of refunds, cashback, or OLX/Quikr purchases.',
    steps: [
      '1. Use Scan → QR Code to paste the decoded QR text/URL or upload a QR screenshot.',
      '2. SURAKSHA AI never opens decoded URLs or initiates payments automatically.',
      '3. Never enter your UPI PIN to "receive" money.',
      '4. If money was debited fraudulently, call 1930 immediately.',
    ],
    helpline: '1930',
    urgent: true,
  },
  {
    id: 'otp_scams',
    tags: ['otp', 'pin', 'cvv', 'password', 'shared', 'share kiya', 'bata diya', 'de diya', 'upi pin'],
    title: 'OTP / UPI PIN Compromise Containment',
    summary:
      'If you shared an OTP, UPI PIN, CVV, or banking password with an unverified caller or link, act within minutes to limit financial loss.',
    steps: [
      '1. Immediately block your debit/credit card or disable UPI inside your official bank app.',
      '2. Call 1930 (National Cyber Crime Helpline) and file a complaint at cybercrime.gov.in.',
      '3. Keep transaction IDs, phone numbers, and screenshots saved in Evidence Vault.',
      '4. Ignore any follow-up calls offering "refund" or "cancellation" OTPs.',
    ],
    helpline: '1930',
    urgent: true,
  },
  {
    id: 'digital_arrest',
    tags: ['digital arrest', 'cbi', 'police', 'ed', 'customs', 'narcotics', 'video call', 'skype', 'warrant', 'arrest'],
    title: 'Digital Arrest & Fake Police Extortion',
    summary:
      'Real Indian Police, CBI, ED, Customs, and Courts NEVER conduct "digital arrests", video hearings, or demand security-deposit transfers over WhatsApp or Skype.',
    steps: [
      '1. Disconnect the video/audio call immediately.',
      '2. Do NOT transfer any "verification" or "clearance" deposit.',
      '3. Tell a trusted family member immediately — scammers rely on panic and isolation.',
      '4. Report the number at cybercrime.gov.in or call 1930.',
    ],
    helpline: '1930',
    urgent: true,
  },
  {
    id: 'phishing_links',
    tags: ['link', 'url', 'phishing', 'website', 'click', 'kyc', 'sbi', 'hdfc', 'icici', 'apk', 'download', 'anydesk'],
    title: 'Suspicious Links, Phishing & Malicious APKs',
    summary:
      'Phishing links mimic banks or government portals using lookalike domains, URL shorteners (bit.ly/tinyurl), raw IP addresses, or disposable TLDs (.top, .xyz). Unknown .apk files and remote-access apps (AnyDesk, QuickSupport) allow attackers to read OTPs and control your phone.',
    steps: [
      '1. Do NOT click the link or install any APK sent via SMS/WhatsApp.',
      '2. Paste the URL into Scan → Link to inspect domain spoofing, redirects, and threat indicators.',
      '3. If you already installed a suspicious app, turn ON Airplane Mode, uninstall it, and change banking passwords from another device.',
    ],
    helpline: '1930',
    urgent: false,
  },
  {
    id: 'electricity_scam',
    tags: ['electricity', 'bijli', 'power cut', 'discom', 'pgvcl', 'bescom', 'msedcl', '9:30'],
    title: 'Electricity Bill Disconnection Scam',
    summary:
      'Scammers send SMS from personal 10-digit numbers claiming your electricity will be cut tonight unless you call them or pay immediately.',
    steps: [
      '1. Do NOT call the personal mobile number listed in the message.',
      '2. Verify your actual bill in your official DISCOM app/portal or a trusted UPI bill-pay app.',
      '3. Never download AnyDesk/TeamViewer for "bill update".',
    ],
  },
  {
    id: 'risk_vs_confidence',
    tags: ['risk score', 'confidence', 'result', 'safe', 'low', 'medium', 'high', 'critical', 'uncertain', 'meaning'],
    title: 'Understanding Risk Score vs Confidence',
    summary:
      'In SURAKSHA AI scan results, Risk Score (0–100%) estimates how severe the threat indicators are, while Confidence (0–100%) reflects how strongly the available signal supports that assessment. Unverified URLs without external threat intelligence are labeled LOW (unverified) rather than SAFE.',
    steps: [
      '1. CRITICAL / HIGH: Strong fraud indicators — do not respond, click, or pay.',
      '2. MEDIUM: Suspicious or unverified urgency/payment request — verify via official channels.',
      '3. LOW / SAFE: No high-risk indicators found, though always double-check unknown senders.',
    ],
  },
  {
    id: 'guest_mode',
    tags: ['guest', 'login', 'register', 'account', 'offline', 'sign in', 'signup'],
    title: 'Guest Mode vs Signed-In Account',
    summary:
      'Guest Mode lets you use SURAKSHA AI offline scanning (messages, links, QR payloads, local history, and automatic on-device Android SMS/notification screening) without creating an account. Signing in with the backend enables cloud history sync, Evidence Vault sync, and Family Circle.',
    steps: [
      '1. Tap Guest Mode on the login screen to start immediately with offline scanners.',
      '2. Register or sign in anytime once connected to the production backend server.',
    ],
  },
  {
    id: 'family_emergency',
    tags: ['son', 'daughter', 'kidnap', 'hospital', 'accident', 'jail', 'bail', 'bachao', 'family'],
    title: 'Family Emergency & AI Voice Extortion',
    summary:
      'Scammers sometimes fake a relative being arrested, hospitalized, or kidnapped to trigger panic UPI transfers.',
    steps: [
      '1. Pause and call your family member directly on their saved phone number.',
      '2. If unreachable, contact a roommate, colleague, school/college, or nearby relative.',
      '3. Never send money under panic or threats.',
      '4. Call 112 for real emergencies or 1930 for cyber extortion.',
    ],
    helpline: '112',
    urgent: true,
  },
];

function retrieveKnowledge(query) {
  const lower = String(query || '').toLowerCase();
  if (!lower.trim()) return [];

  const scored = KNOWLEDGE_ENTRIES.map((entry) => {
    let score = 0;
    for (const tag of entry.tags) {
      if (lower.includes(tag)) {
        score += tag.includes(' ') ? 3 : 2;
      }
    }
    return { entry, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map((x) => x.entry);
}

function buildKnowledgeContext(entries) {
  if (!entries || entries.length === 0) return '';
  return entries
    .map((e) => `### ${e.title}\n${e.summary}\n${e.steps.join('\n')}`)
    .join('\n\n');
}

module.exports = {
  KNOWLEDGE_ENTRIES,
  retrieveKnowledge,
  buildKnowledgeContext,
};
