/**
 * SURAKSHA AI — Structured Scam Call Response Engine
 *
 * Covers 17 scam-call categories with safe, non-confrontational,
 * user-controlled suggested responses, scammer tactics, warnings,
 * and emergency escalation. Never reveals personal/OTP/PIN details.
 */

export interface CallResponseStrategy {
  categoryId: string;
  label: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  tactics: string[];
  warning: string;
  safeResponses: {
    en: string;
    hi: string;
  };
  actions: string[];
  escalate1930: boolean;
}

const STRATEGIES: Array<{
  pattern: RegExp;
  strategy: CallResponseStrategy;
}> = [
  {
    pattern: /\b(otp|one\s*time\s*password|otp\s*bata|otp\s*share|otp\s*dijiye|otp\s*bataiye)\b/i,
    strategy: {
      categoryId: 'OTP_FRAUD',
      label: 'OTP Fraud Attempt',
      riskLevel: 'CRITICAL',
      tactics: ['Urgency & fear', 'Fake verification request'],
      warning: 'No bank, government office, or delivery agent ever asks for an OTP on a call.',
      safeResponses: {
        en: 'I will not share any OTP, PIN, or password. I will contact my bank directly through its official channel.',
        hi: 'Main koi OTP, PIN ya password share nahi karunga. Main seedha apni bank branch ya official helpline par contact karunga.',
      },
      actions: ['End the call immediately.', 'Never read out any SMS code.', 'Call 1930 if an OTP was already shared.'],
      escalate1930: true,
    },
  },
  {
    pattern: /\b(upi\s*pin|mpin|pin\s*enter|pin\s*dalo|qr\s*code|scan\s*qr|payment\s*receive)\b/i,
    strategy: {
      categoryId: 'UPI_PIN_FRAUD',
      label: 'UPI PIN / QR Fraud',
      riskLevel: 'CRITICAL',
      tactics: ['Fake refund or payment claim', 'PIN/QR coercion'],
      warning: 'Entering your UPI PIN or scanning a QR code ONLY sends money—it never receives money.',
      safeResponses: {
        en: 'I do not enter my UPI PIN or scan a QR code to receive money. I am ending this call now.',
        hi: 'Paise receive karne ke liye UPI PIN ya QR code scan nahi lagta. Main yeh call kaat raha hoon.',
      },
      actions: ['Do not scan any QR code.', 'Decline unknown collect requests.', 'Report fraudulent handles to 1930.'],
      escalate1930: true,
    },
  },
  {
    pattern: /\b(digital\s*arrest|video\s*call|skype|virtual\s*hearing|arrest\s*warrant|warrant)\b/i,
    strategy: {
      categoryId: 'DIGITAL_ARREST',
      label: 'Digital Arrest Extortion',
      riskLevel: 'CRITICAL',
      tactics: ['Authority impersonation', 'Isolation & panic'],
      warning: 'Indian law enforcement never conducts digital arrests or bail settlements over calls or video.',
      safeResponses: {
        en: 'I will not share personal details or transfer money on an unsolicited call. I will verify any official notice in person at a local police station.',
        hi: 'Main kisi anjaan call par personal jaankari ya paise nahi bhejunga. Zaroorat hogi to nazdeeki police station jaakar verify karunga.',
      },
      actions: ['Disconnect immediately.', 'Do not transfer any clearance deposit.', 'Inform a family member and dial 1930.'],
      escalate1930: true,
    },
  },
  {
    pattern: /\b(cbi|police|dcp|narcotics|ncb|ed\s*office|crime\s*branch|police\s*department)\b/i,
    strategy: {
      categoryId: 'FAKE_POLICE',
      label: 'Fake Police Impersonation',
      riskLevel: 'CRITICAL',
      tactics: ['Fake legal threat', 'Immediate compliance pressure'],
      warning: 'Officials never demand money transfers or Aadhaar details over personal mobile calls.',
      safeResponses: {
        en: 'Please send any official notice through proper channels. I will verify directly with my nearest police station.',
        hi: 'Kripya official notice bhejein. Main apne nazdeeki police station se khud verify karunga.',
      },
      actions: ['Hang up calmly.', 'Block the number.', 'Call 1930 or 112 if threatened.'],
      escalate1930: true,
    },
  },
  {
    pattern: /\b(anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|remote\s*access|access\s*de)\b/i,
    strategy: {
      categoryId: 'REMOTE_ACCESS',
      label: 'Remote Access Scam',
      riskLevel: 'CRITICAL',
      tactics: ['Tech-support pretext', 'Device takeover attempt'],
      warning: 'Remote-access apps let callers view OTPs and control banking apps on your phone.',
      safeResponses: {
        en: 'I do not install screen-sharing or remote-access apps on the instruction of callers. Goodbye.',
        hi: 'Main kisi caller ke kehne par AnyDesk ya screen-sharing app install nahi karta. Dhanyavaad.',
      },
      actions: ['Never install remote apps.', 'If already installed, turn ON Airplane Mode and uninstall it.', 'Call 1930 if money was debited.'],
      escalate1930: true,
    },
  },
  {
    pattern: /\b(kyc|kyc\s*expire|pan\s*card|aadhaar\s*update|re-?kyc)\b/i,
    strategy: {
      categoryId: 'FAKE_KYC',
      label: 'Fake KYC Verification',
      riskLevel: 'HIGH',
      tactics: ['Account suspension threat', 'Phishing link or APK delivery'],
      warning: 'Banks never force KYC updates over unsolicited calls or third-party links.',
      safeResponses: {
        en: 'I will complete any KYC update only inside my official bank app or at my bank branch.',
        hi: 'Main apna KYC sirf apni official bank app ya branch mein jaakar update karunga.',
      },
      actions: ['Do not click SMS links or install APKs.', 'Check your status in the official bank app.'],
      escalate1930: true,
    },
  },
  {
    pattern: /\b(account\s*block|account\s*band|account\s*suspend|card\s*block|freeze)\b/i,
    strategy: {
      categoryId: 'ACCOUNT_BLOCK',
      label: 'Account Blocking Threat',
      riskLevel: 'HIGH',
      tactics: ['Panic urgency', 'Credential harvesting'],
      warning: 'Scammers fabricate account blocks so you act before checking with your bank.',
      safeResponses: {
        en: 'I will verify my account status directly using the official helpline printed on the back of my bank card.',
        hi: 'Main apne card ke peeche diye gaye official helpline number par call karke account check karunga.',
      },
      actions: ['Disconnect and check your official bank app.', 'Never share card CVV or netbanking password.'],
      escalate1930: false,
    },
  },
  {
    pattern: /\b(bank|sbi|hdfc|icici|axis|pnb|manager|bank\s*officer)\b/i,
    strategy: {
      categoryId: 'FAKE_BANK',
      label: 'Fake Bank Representative',
      riskLevel: 'HIGH',
      tactics: ['Brand trust exploitation', 'Urgent verification request'],
      warning: 'Unverified callers claiming to be bank staff cannot demand confidential details.',
      safeResponses: {
        en: 'Thank you for letting me know. I will hang up and call my bank directly using its official number.',
        hi: 'Jaankari ke liye dhanyavaad. Main call cut karke apni bank ke official number par khud call karunga.',
      },
      actions: ['Verify independently on the official bank website or app.'],
      escalate1930: false,
    },
  },
  {
    pattern: /\b(trai|dot|sim\s*block|sim\s*deactivate|electricity|bijli|power\s*cut|government|income\s*tax)\b/i,
    strategy: {
      categoryId: 'FAKE_GOVT',
      label: 'Fake Government / Utility Official',
      riskLevel: 'HIGH',
      tactics: ['Fear of disconnection', 'Authority pressure'],
      warning: 'Government agencies and power utilities do not threaten immediate disconnection from personal numbers.',
      safeResponses: {
        en: 'I will check my status directly on the official government or utility website. I am ending this call.',
        hi: 'Main official website ya portal par khud status check karunga. Main call band kar raha hoon.',
      },
      actions: ['Do not call back personal mobile numbers.', 'Check Sanchar Saathi / DISCOM official portals.'],
      escalate1930: false,
    },
  },
  {
    pattern: /\b(fedex|dhl|courier|parcel|customs|taiwan|illegal\s*drugs|contraband)\b/i,
    strategy: {
      categoryId: 'COURIER_FRAUD',
      label: 'Courier / Customs Fraud',
      riskLevel: 'HIGH',
      tactics: ['Fabricated contraband claim', 'Settlement extortion'],
      warning: 'Customs and courier companies never settle criminal cases over phone payments.',
      safeResponses: {
        en: 'I do not make payments or share Aadhaar details over unsolicited courier calls.',
        hi: 'Main kisi anjaan courier call par Aadhaar ya paise nahi dunga.',
      },
      actions: ['Hang up immediately.', 'Block the caller and report to 1930 if coerced.'],
      escalate1930: true,
    },
  },
  {
    pattern: /\b(investment|double\s*money|guaranteed\s*return|trading|crypto|ipo|vip\s*group)\b/i,
    strategy: {
      categoryId: 'INVESTMENT_FRAUD',
      label: 'Investment Fraud',
      riskLevel: 'HIGH',
      tactics: ['Unrealistic profit lure', 'Urgent deposit pressure'],
      warning: 'No legitimate platform guarantees rapid risk-free returns over phone calls or chat groups.',
      safeResponses: {
        en: 'I do not make investment decisions over unsolicited calls. Please do not contact me again.',
        hi: 'Main anjaan call par koi investment nahi karta. Kripya dobara call na karein.',
      },
      actions: ['Verify entities on SEBI official directories.', 'Never send deposits to personal UPI IDs.'],
      escalate1930: false,
    },
  },
  {
    pattern: /\b(loan|processing\s*fee|instant\s*loan|credit\s*limit|pre-?approved)\b/i,
    strategy: {
      categoryId: 'LOAN_FRAUD',
      label: 'Loan Processing Fee Scam',
      riskLevel: 'HIGH',
      tactics: ['Upfront fee trap', 'Fake approval urgency'],
      warning: 'Legitimate RBI-registered lenders deduct fees from disbursement, not upfront personal UPI transfers.',
      safeResponses: {
        en: 'I do not pay upfront processing fees over phone calls. I will apply only through official bank channels.',
        hi: 'Main call par koi advance loan fee nahi dunga. Zaroorat hone par official bank se apply karunga.',
      },
      actions: ['Never pay upfront fees for loan approvals.'],
      escalate1930: false,
    },
  },
  {
    pattern: /\b(job|part\s*time|work\s*from\s*home|registration\s*fee|telegram\s*task|youtube\s*like)\b/i,
    strategy: {
      categoryId: 'JOB_FRAUD',
      label: 'Job / Task Fraud',
      riskLevel: 'MEDIUM',
      tactics: ['Easy money promise', 'Escalating prepaid task fees'],
      warning: 'Genuine employers never charge candidates upfront deposits to unlock work or salary.',
      safeResponses: {
        en: 'I do not pay registration or task fees for job offers. Goodbye.',
        hi: 'Main job ya task ke liye koi registration fee nahi deta. Dhanyavaad.',
      },
      actions: ['Exit suspicious groups and do not transfer prepaid task amounts.'],
      escalate1930: false,
    },
  },
  {
    pattern: /\b(customer\s*care|helpline|refund|cashback|complaint\s*desk)\b/i,
    strategy: {
      categoryId: 'FAKE_CUSTOMER_CARE',
      label: 'Fake Customer Care Call',
      riskLevel: 'MEDIUM',
      tactics: ['Refund pretext', 'Remote app or link redirection'],
      warning: 'Only trust customer-care numbers listed inside the official app or website.',
      safeResponses: {
        en: 'I will raise any support request directly inside the official app rather than on an incoming call.',
        hi: 'Main apni shikayat ya refund request seedha official app ke andar karunga.',
      },
      actions: ['Do not click refund links or enter UPI PINs.'],
      escalate1930: false,
    },
  },
  {
    pattern: /\b(pay\s*now|send\s*money|transfer|collect\s*request|advance\s*payment)\b/i,
    strategy: {
      categoryId: 'PAYMENT_COLLECT',
      label: 'Payment Pressure Scam',
      riskLevel: 'HIGH',
      tactics: ['Urgent payment demand', 'Social engineering'],
      warning: 'Never send money based solely on urgency from an unverified caller.',
      safeResponses: {
        en: 'I never send urgent payments over unsolicited calls. I will verify this independently first.',
        hi: 'Main bina verify kiye kisi anjaan call par paise nahi bhejta.',
      },
      actions: ['Pause and verify the request independently with family or the official organization.'],
      escalate1930: false,
    },
  },
];

const FALLBACK_STRATEGY: CallResponseStrategy = {
  categoryId: 'SOCIAL_ENGINEERING',
  label: 'Suspicious Call Pattern',
  riskLevel: 'MEDIUM',
  tactics: ['Unverified claim or pressure'],
  warning: 'If anything feels urgent, secretive, or demands money/codes, end the call and verify independently.',
  safeResponses: {
    en: 'I prefer not to share personal or financial details on unsolicited calls. I will verify this directly through official channels.',
    hi: 'Main anjaan call par personal ya financial details share nahi karta. Main official channel se verify karunga.',
  },
  actions: ['Stay calm and do not share OTPs, PINs, or personal documents.', 'Ask a trusted family member or check via SURAKSHA AI Assistant.'],
  escalate1930: false,
};

export function generateSafeCallResponse(transcript: string, riskScore?: number): CallResponseStrategy {
  const clean = String(transcript || '').trim();
  for (const entry of STRATEGIES) {
    if (entry.pattern.test(clean)) {
      return entry.strategy;
    }
  }
  if (typeof riskScore === 'number' && riskScore >= 70) {
    return {
      ...FALLBACK_STRATEGY,
      riskLevel: 'HIGH',
      label: 'High-Risk Emerging Scam Call',
      escalate1930: true,
    };
  }
  return FALLBACK_STRATEGY;
}
