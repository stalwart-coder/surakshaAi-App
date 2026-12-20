export interface ScamKeywordRule {
  category: string;
  weight: number;
  tactics: string[];
  patterns: RegExp[];
  reasons: {
    title: string;
    description: string;
    severity: 'INFO' | 'WARNING' | 'DANGER';
    indicatorType: 'URGENCY' | 'IMPERSONATION' | 'THREAT' | 'SUSPICIOUS_LINK' | 'FINANCIAL' | 'ISOLATION' | 'GRAMMAR_TRAP';
  }[];
}

export const SCAM_RULES: ScamKeywordRule[] = [
  {
    category: 'Digital Arrest / Police Extortion',
    weight: 95,
    tactics: ['Authority', 'Fear', 'Isolation', 'Urgency'],
    patterns: [
      /(digital\s*arrest|cyber\s*police|police\s*department|police\s*se\s*bol|cbi|dcp|delhi\s*police|mumbai\s*police|trai|customs|narcotics|ed\s*office|court\s*warrant|supreme\s*court)/i,
      /(call\s*disconnect\s*mat\s*karna|video\s*call\s*par\s*statement|skype|don'?t\s*hang\s*up|kisi\s*ko\s*mat\s*batana|secret\s*investigation)/i,
      /(aadhaar.*illegal|sim\s*block.*crime|drugs.*parcel|taiwan\s*courier|money\s*laundering)/i
    ],
    reasons: [
      {
        title: 'Digital Arrest / Authority Impersonation',
        description: 'Indian Law Enforcement never conducts arrests or trials over video calls (WhatsApp/Skype). Real police never use "Digital Arrest".',
        severity: 'DANGER',
        indicatorType: 'IMPERSONATION'
      },
      {
        title: 'Extreme Isolation & Coercion',
        description: 'Demanding you do not disconnect or speak with family members is a textbook psychological coercion tactic.',
        severity: 'DANGER',
        indicatorType: 'ISOLATION'
      }
    ]
  },
  {
    category: 'Bank KYC Expiry & Account Block',
    weight: 90,
    tactics: ['Urgency', 'Fear', 'Authority'],
    patterns: [
      /(account\s*(bandh|block|suspend|freeze|deactivate|expire)|sim\s*(block|deactivate|band)|yono.*block|debit\s*card\s*block)/i,
      /(turant|immediately|aaj\s*hi|within\s*24\s*hours|24\s*ghante|urgent\s*kyc|kyc\s*(update|expire)|details\s*share|otp\s*(bataiye|bataye|share|dijiye|send))/i,
      /(તમારું.*(બંધ|એકાઉન્ટ|બ્લોક)|તાત્કાલિક|તરત\s*જ.*(કેવાયસી|kyc))/i,
      /(बैंक\s*खाता|बंद\s*हो\s*जाएगा|तुरंत.*(अपडेट|क्लिक)|ব্যাংক\s*অ্যাকাউন্ট|ব্লক|வங்கி\s*கணக்கு|முடக்கப்படும்)/i,
      /(apk|sbi-.*\.site|pnb-.*\.top|hdfc-.*\.xyz|\.apk|tinyurl|bit\.ly)/i
    ],
    reasons: [
      {
        title: 'Urgent Account Suspension Threat',
        description: 'Scammers instill panic by claiming your bank account will be closed or frozen today.',
        severity: 'DANGER',
        indicatorType: 'THREAT'
      },
      {
        title: 'Suspicious Third-Party Link / APK',
        description: 'Directs user to unofficial web domains or requests APK downloads instead of official App Store.',
        severity: 'DANGER',
        indicatorType: 'SUSPICIOUS_LINK'
      }
    ]
  },
  {
    category: 'Electricity / Utility Disconnection',
    weight: 85,
    tactics: ['Urgency', 'Fear'],
    patterns: [
      /(electricity\s*power\s*will\s*be\s*disconnected|power\s*cut|9:?30\s*pm|bijli\s*kat|previous\s*month\s*bill)/i,
      /(વીજળી.*(કટ|કનેક્શન|કાપવામાં)|pgvcl|dgvcl|torrent\s*power|bses|msedcl)/i,
      /(electricity\s*officer|bijli\s*adhikari)/i
    ],
    reasons: [
      {
        title: 'Nighttime Utility Disconnection Panic',
        description: 'Claiming your electricity will be cut at 9:30 PM tonight forces victims into hasty payments to personal phone numbers.',
        severity: 'DANGER',
        indicatorType: 'THREAT'
      }
    ]
  },
  {
    category: 'Family Emergency Extortion',
    weight: 95,
    tactics: ['Fear', 'Emotional Pressure', 'Urgency', 'Isolation'],
    patterns: [
      /(bete\s*ko\s*arrest|accident|hospital|operation|bail\s*money|police\s*custody|rape\s*case|murder\s*case)/i,
      /(દીકરા.*(ધરપકડ|અકસ્માત|હોસ્પિટલ)|બચાવો)/i,
      /(turant\s*paise|emergency\s*fund|doctor\s*fees|police\s*ko\s*mat\s*batao)/i
    ],
    reasons: [
      {
        title: 'Family Kidnap / Emergency Extortion',
        description: 'Scammers exploit parental distress by falsely claiming a son/daughter is hospitalized or locked in jail.',
        severity: 'DANGER',
        indicatorType: 'ISOLATION'
      }
    ]
  },
  {
    category: 'Courier / Customs Seizure',
    weight: 80,
    tactics: ['Authority', 'Fear', 'Urgency'],
    patterns: [
      /(fedex|dhl|courier|parcel).*?(customs|seized|drugs|passport|illegal|taiwan)/i,
      /(trai|sim\s*block|disconnection).*?(crime|police|2\s*hours)/i
    ],
    reasons: [
      {
        title: 'Fake Courier / Customs Seizure Claim',
        description: 'Fraudsters claim a parcel containing contraband was seized in your name to extort settlement fees.',
        severity: 'DANGER',
        indicatorType: 'IMPERSONATION'
      }
    ]
  },
  {
    category: 'Lottery & Prize Advance-Fee',
    weight: 75,
    tactics: ['Greed', 'Urgency'],
    patterns: [
      /(kbc|lottery|lucky\s*draw|jackpot).*?(winner|won|lakh|crore|prize|inaam)/i,
      /(processing\s*fee|registration\s*fee|tax\s*fee).*?(claim|prize|lottery)/i
    ],
    reasons: [
      {
        title: 'Advance-Fee Lottery Lure',
        description: 'Promises fake lottery winnings while demanding upfront registration or tax fees.',
        severity: 'WARNING',
        indicatorType: 'FINANCIAL'
      }
    ]
  },
  {
    category: 'Task / Part-Time Job / Crypto Scam',
    weight: 75,
    tactics: ['Greed', 'Urgency'],
    patterns: [
      /(earn\s*₹?\d+\s*daily|part\s*time\s*job|work\s*from\s*home|like\s*youtube\s*videos|hotel\s*review|telegram\s*group|prepaid\s*task)/i,
      /(daily\s*income|guaranteed\s*return|crypto\s*bonus|deposit\s*₹?\d+\s*get\s*₹?\d+|vip\s*trading|loan\s*processing\s*fee|instant\s*loan.*fee)/i
    ],
    reasons: [
      {
        title: 'Unrealistic Guaranteed Earnings',
        description: 'Promises high daily income for basic tasks (liking videos) before demanding upfront prepaid deposits.',
        severity: 'WARNING',
        indicatorType: 'FINANCIAL'
      }
    ]
  },
  {
    category: 'Remote Access / Screen-Share Scam',
    weight: 92,
    tactics: ['Urgency', 'Authority'],
    patterns: [
      /(anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|access\s*de\s*dijiye|remote\s*access)/i
    ],
    reasons: [
      {
        title: 'Remote Screen-Sharing Solicitation',
        description: 'Scammers ask victims to install AnyDesk or TeamViewer to steal OTPs and control banking apps.',
        severity: 'DANGER',
        indicatorType: 'IMPERSONATION'
      }
    ]
  },
  {
    category: 'QR Code / UPI Receive Manipulation',
    weight: 88,
    tactics: ['Greed', 'Urgency'],
    patterns: [
      /(qr\s*code\s*scan\s*karo|scan\s*qr.*receive|payment\s*receive\s*ho\s*jayegi|upi\s*pin.*receive|refund\s*qr)/i
    ],
    reasons: [
      {
        title: 'Deceptive QR / UPI Receive Claim',
        description: 'Scanning a QR code or entering a UPI PIN ONLY sends money — it is never required to receive money.',
        severity: 'DANGER',
        indicatorType: 'FINANCIAL'
      }
    ]
  },
  {
    category: 'Legitimate Transaction / OTP (Safe)',
    weight: 0,
    tactics: [],
    patterns: [
      /(your\s*otp\s*for.*is\s*\d{4,8}|do\s*not\s*share\s*this\s*otp\s*with\s*anyone|valid\s*for\s*\d+\s*mins)/i,
      /(swiggy|zomato|amazon\s*delivery|flipkart\s*order|uber|ola|irctc\s*ticket)/i
    ],
    reasons: [
      {
        title: 'Verified Anti-Fraud Warning Present',
        description: 'Message contains official safety disclaimers reminding the user never to share the OTP with anyone.',
        severity: 'INFO',
        indicatorType: 'FINANCIAL'
      }
    ]
  }
];
