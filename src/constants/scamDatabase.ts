import { ThreatEncyclopediaEntry } from '../types/security';

export const THREAT_ENCYCLOPEDIA: ThreatEncyclopediaEntry[] = [
  {
    id: 'threat-digital-arrest',
    title: 'Digital Arrest & Law Enforcement Impersonation',
    hindiTitle: 'डिजिटल अरेस्ट और फर्जी पुलिस धमकी',
    gujaratiTitle: 'ડિજિટલ અરેસ્ટ અને નકલી પોલીસ સ્કેમ',
    category: 'Impersonation / Extortion',
    severity: 'CRITICAL',
    howItWorks: [
      'Scammers impersonate CBI, Mumbai/Delhi Police, TRAI, or Customs officials via audio or Skype/WhatsApp video call.',
      'They claim your Aadhaar or mobile number is linked to money laundering, drug parcels (FedEx/DHL), or illegal bank accounts.',
      'Victims are placed under "Digital Arrest" and ordered never to disconnect the call under penalty of immediate physical arrest.',
      'Scammers demand "verification transfers" or RBI bond purchases to temporary "safe escrow accounts".'
    ],
    commonPhrases: [
      { text: 'Main Cyber Crime Cell se Inspector Sharma bol raha hoon.', lang: 'Hinglish', meaning: 'I am speaking as Inspector Sharma from Cyber Crime Cell.' },
      { text: 'Call disconnect kiya toh warrant issue hoga aur arrest team bhejenge.', lang: 'Hinglish', meaning: 'If you disconnect, arrest warrant will be issued immediately.' },
      { text: 'Aapka Aadhaar 14 fake bank accounts mein use hua hai.', lang: 'Hinglish', meaning: 'Your Aadhaar is linked to 14 illicit bank accounts.' },
      { text: 'RBI clearance verification ke liye amount security deposit karein.', lang: 'Hinglish', meaning: 'Deposit security money for RBI clearance verification.' }
    ],
    warningSigns: [
      'Indian Police / CBI NEVER conduct arrests or judicial trials over Skype or WhatsApp video calls.',
      'Government agencies NEVER ask you to transfer funds to any "safe verification account".',
      'The caller forbids you from talking to your family or hanging up the call.',
      'Fake digital identity cards, forged arrest warrants, or fake Supreme Court notices shown over camera.'
    ],
    immediateCountermeasures: [
      'Disconnect the call immediately without hesitation.',
      'Do not transfer a single rupee.',
      'Block the caller on WhatsApp and reporting channels.',
      'Report the number on national cyber helpline: Call 1930 or visit cybercrime.gov.in.'
    ],
    realisticSampleScenario: 'Caller: "Main CBI Officer bol raha hoon Delhi se. Aapka parcel pakda gaya hai Taiwan courier mein jisme narcotics hai. Turant statement record kijiye video call par."',
    victimTargetGroup: 'Senior citizens, homemakers, working professionals, and retirees.',
    officialAdvisorySource: 'MHA Indian Cybercrime Coordination Centre (I4C) & CERT-In Public Advisory'
  },
  {
    id: 'threat-bank-kyc-apk',
    title: 'Bank KYC Expiry & Malicious APK Installation',
    hindiTitle: 'बैंक केवाईसी एक्सपायरी और एपीके फ्रॉड',
    gujaratiTitle: 'બેંક કેવાયસી અને બોગસ લિંક સ્કેમ',
    category: 'Phishing / Malware',
    severity: 'CRITICAL',
    howItWorks: [
      'Victims receive urgent SMS/WhatsApp claiming their SBI, HDFC, PNB, or ICICI account/debit card is blocked today.',
      'The message includes a suspicious link like sbi-kyc-update.apk or tinyurl.com/sbi-verify.',
      'Opening the link downloads a trojan APK that steals SMS OTPs, credentials, and screen touches.'
    ],
    commonPhrases: [
      { text: 'Dear Customer, your SBI YONO account will be blocked today. Click link to update Pan.', lang: 'English/Hinglish', meaning: 'Urgent account block threat' },
      { text: 'તમારું SBI account આજે બંધ થશે. Please KYC update કરવા માટે આ link પર click કરો.', lang: 'Gujlish', meaning: 'Your SBI account will close today. Click link to update KYC.' },
      { text: 'Turant KYC na karne par 24 ghante mein account permanently freeze kar diya jayega.', lang: 'Hinglish', meaning: 'Account will freeze in 24 hours if KYC not done.' }
    ],
    warningSigns: [
      'Official banks NEVER send SMS from personal 10-digit mobile numbers or unknown sender IDs.',
      'Banks NEVER ask you to download .apk files to update PAN or Aadhaar.',
      'URL structure has wrong domain (e.g. sbi-yono-update.online instead of onlinesbi.sbi).'
    ],
    immediateCountermeasures: [
      'Do NOT click the link or install any downloaded APK file.',
      'If already installed, turn on Airplane Mode, uninstall the malicious app, and contact your bank to freeze internet banking.',
      'Check account status only via the official bank app downloaded from Google Play Store or bank branch.'
    ],
    realisticSampleScenario: 'SMS from +91-9876543210: "Dear User, Your PNB Bank Account suspended due to incomplete PAN card. Update now: http://pnb-verify-quick.site/pan"',
    victimTargetGroup: 'All bank account holders, especially smartphone users unfamiliar with APK sideloading risks.',
    officialAdvisorySource: 'Reserve Bank of India (RBI) "Kehta Hai" Consumer Awareness'
  },
  {
    id: 'threat-electricity-bill',
    title: 'Electricity Bill Disconnection Threat',
    hindiTitle: 'बिजली बिल और रात को बिजली काटने की धमकी',
    gujaratiTitle: 'વીજળી બિલ કનેક્શન કાપવાની ધમકી',
    category: 'Social Engineering / Remote Access',
    severity: 'HIGH',
    howItWorks: [
      'An alarming SMS arrives claiming your electricity power will be disconnected at 9:30 PM tonight due to unpaid previous month bill.',
      'Instructs victim to urgently call an alleged "Electricity Officer" mobile number.',
      'The scammer asks the victim to pay ₹10 using a remote desktop app (AnyDesk, TeamViewer QuickSupport) or fake payment link to steal banking credentials.'
    ],
    commonPhrases: [
      { text: 'Dear Consumer, your electricity power will be disconnected tonight at 9:30 PM from electricity office.', lang: 'English/Hinglish', meaning: 'Nighttime disconnection fear tactic' },
      { text: 'કૃપા કરીને વીજળી બિલ અપડેટ કરવા માટે આપેલા નંબર પર તાત્કાલિક સંપર્ક કરો.', lang: 'Gujlish', meaning: 'Please contact immediately to update electricity bill.' },
      { text: 'Bijli officer se baat karein +91-8877665544 par turant.', lang: 'Hinglish', meaning: 'Call electricity officer immediately.' }
    ],
    warningSigns: [
      'Power distribution companies (Tata Power, BSES, PGVCL, MSEDCL) send official bills with consumer numbers, not personal mobile phone numbers.',
      'Disconnection notices are served by formal physical letters with statutory notice periods, never random same-day evening SMS.'
    ],
    immediateCountermeasures: [
      'Never call the personal mobile number listed in the SMS.',
      'Check your electricity bill status directly in your official electricity provider portal or UPI app (PhonePe/GPay/Paytm electricity section).'
    ],
    realisticSampleScenario: 'SMS: "Dear Consumer your power connection will be disconnected tonight at 9:30 PM from electricity office. Because your previous month bill was not updated. Please immediately contact our electricity officer 9332211440."',
    victimTargetGroup: 'Elderly householders, shopkeepers, residential tenants.',
    officialAdvisorySource: 'Ministry of Power & State Discom Official Directives'
  },
  {
    id: 'threat-family-emergency',
    title: 'Family Kidnap & Accident Extortion Scam',
    hindiTitle: 'परिवार आपातकाल / झूठी गिरफ्तारी फिरौती',
    gujaratiTitle: 'કુટુંબ ઇમરજન્સી અને અકસ્માત સ્કેમ',
    category: 'Psychological Fear Extortion',
    severity: 'CRITICAL',
    howItWorks: [
      'Scammers call parents/grandparents claiming their child has met with a fatal road accident or has been arrested in a hotel raid/crime.',
      'They play fake sobbing audio in the background screaming "Mummy/Papa bachao".',
      'Demand immediate transfer of ₹25,000 to ₹2,00,000 to doctor hospital account or police settlement fee.'
    ],
    commonPhrases: [
      { text: 'Aapka beta college ke pass accident mein hospitalize hai, operation ke liye turant paise bhejo.', lang: 'Hinglish', meaning: 'Your son is injured in accident, send money for surgery immediately.' },
      { text: 'તમારા દીકરાની પોલીસે ધરપકડ કરી છે, તાત્કાલિક સેટલમેન્ટ માટે ₹50,000 મોકલો.', lang: 'Gujlish', meaning: 'Your son is arrested by police, send ₹50k for settlement.' }
    ],
    warningSigns: [
      'High emotional distress caused deliberately so parents cannot think rationally.',
      'Refusal to let you speak directly with your son/daughter for more than 2 seconds.',
      'Demanding payment via UPI QR code or instant digital transfer.'
    ],
    immediateCountermeasures: [
      'PAUSE. Breathe. Do NOT send money.',
      'Call your family member directly on their known saved phone number.',
      'If their phone is unreachable, call their friend, college roommate, hostel warden, or office colleague.'
    ],
    realisticSampleScenario: 'Urgent call from unknown number: "Aapke bete ko police ne arrest kar liya hai rape/drugs case mein. Agar bachana chahte ho toh turant ₹50,000 is UPI par bhejo warna remand mein jayega."',
    victimTargetGroup: 'Parents of college students, working youth living away from home, and grandparents.',
    officialAdvisorySource: 'Delhi Police & Cyber Crime Cell Emergency Safety Protocol'
  },
  {
    id: 'threat-courier-customs',
    title: 'Fake Courier / FedEx Narcotics Customs Fraud',
    hindiTitle: 'फेडेक्स पार्सल और कस्टम्स ड्रग्स फ्रॉड',
    gujaratiTitle: 'ફેડેક્સ કુરિયર અને કસ્ટમ્સ સ્કેમ',
    category: 'Impersonation / Extortion',
    severity: 'CRITICAL',
    howItWorks: [
      'Scammers call claiming a parcel sent by you from Mumbai to Taiwan/Iran was intercepted by Customs containing 5 passports and MDMA drugs.',
      'They transfer the call to a fake "Police Narcotics Department" setup with realistic police siren sound effects in the background.'
    ],
    commonPhrases: [
      { text: 'FedEx customer care se bol raha hoon, aapka parcel customs hold pe hai.', lang: 'Hinglish', meaning: 'Speaking from FedEx customer care, parcel in customs hold.' },
      { text: 'Customs clearance certificate lene ke liye clearance fee pay karein.', lang: 'Hinglish', meaning: 'Pay clearance fee for customs certificate.' }
    ],
    warningSigns: [
      'Courier companies do not make IVR calls transferring directly to police stations.',
      'Customs authorities never conduct financial settlements over phone calls or UPI.'
    ],
    immediateCountermeasures: [
      'End the call immediately. You did not send any such parcel.',
      'Report on the 1930 Cyber Fraud Helpline.'
    ],
    realisticSampleScenario: 'IVR: "This is FedEx. Press 9 to speak to executive. Your parcel with tracking ID IN-9821 contains contraband and has been flagged by Narcotics Bureau."',
    victimTargetGroup: 'Urban professionals, online shoppers, business owners.',
    officialAdvisorySource: 'Central Board of Indirect Taxes and Customs (CBIC) Advisory'
  }
];

export const DEMO_PRESET_SCENARIOS = [
  {
    id: 'demo-sbi-kyc',
    label: 'Hinglish SBI KYC Threat',
    languageBadge: 'Hinglish (Hindi + English)',
    type: 'TEXT' as const,
    risk: 'HIGH' as const,
    text: 'Dear Customer, aapka SBI YONO account block hone wala hai today. Turant KYC update karne ke liye iss link par click kare: http://sbi-secure-yono-update.in/verify warna card blocked ho jayega.',
    description: 'Classic urgent banking account block with fake domain link.'
  },
  {
    id: 'demo-guj-electricity',
    label: 'Gujlish PGVCL Power Cut',
    languageBadge: 'Gujlish (Gujarati + English)',
    type: 'TEXT' as const,
    risk: 'HIGH' as const,
    text: 'તમારું PGVCL Electricity connection આજે રાત્રે 9:30 વાગ્યે કટ થશે. તમારું પાછલું બિલ અપડેટ નથી. તરત જ અમારા Officer 9825123456 પર call કરીને ₹10 bill update કરો.',
    description: 'Evening power disconnection panic tactic targeting Gujarati consumers.'
  },
  {
    id: 'demo-digital-arrest',
    label: 'Digital Arrest Cyber Police Call',
    languageBadge: 'Hindi + English',
    type: 'CALL_GUARD' as const,
    risk: 'CRITICAL' as const,
    text: 'Officer: Main CBI Cyber Crime Branch se DCP Sharma bol raha hoon. Aapke naam par ek consignment pakda gaya hai Taiwan se jisme 5 fake passports aur narcotics hain. Call disconnect mat karna, aap digital arrest mein hain. Turant verification account mein ₹95,000 deposit kijiye.',
    description: 'Impersonation of senior police officer with isolation and digital arrest command.'
  },
  {
    id: 'demo-family-kidnap',
    label: 'Family Arrest Extortion',
    languageBadge: 'Hinglish',
    type: 'TEXT' as const,
    risk: 'CRITICAL' as const,
    text: 'Aapke bete ko police ne rape case mein arrest kar liya hai. Agar aap turant ₹50,000 transfer nahi karenge to case serious ho jayega aur court mein pesh karenge. Kisi ko batana mat.',
    description: 'Severe psychological extortion claiming family member arrest.'
  },
  {
    id: 'demo-part-time-job',
    label: 'Telegram Daily Income Scam',
    languageBadge: 'English + Hindi',
    type: 'TEXT' as const,
    risk: 'HIGH' as const,
    text: 'Part Time Work from Home! Earn ₹3000 to ₹8000 daily by just liking YouTube videos and Google Maps reviews. No experience needed. Join Telegram channel: https://t.me/daily_crypto_rewards_in immediately.',
    description: 'Task-based crypto recharge financial fraud.'
  },
  {
    id: 'demo-legit-bank-otp',
    label: 'Legitimate Bank OTP Message (Safe)',
    languageBadge: 'English',
    type: 'TEXT' as const,
    risk: 'SAFE' as const,
    text: 'Your OTP for transaction of INR 1,450.00 at Swiggy on HDFC Bank Card ending 4092 is 849201. OTP is valid for 5 mins. Do NOT share OTP with anyone including bank staff.',
    description: 'Legitimate bank OTP containing explicit anti-phishing warnings.'
  }
];

export const DEMO_PRESET_LINKS = [
  {
    url: 'http://sbi-kyc-instant-update.site/login',
    label: 'Fake SBI Banking Portal',
    risk: 'HIGH' as const,
    category: 'Banking Phishing'
  },
  {
    url: 'https://income-tax-refund-gov.in-portal.top/claim',
    label: 'Fake Income Tax Refund Portal',
    risk: 'HIGH' as const,
    category: 'Government Impersonation'
  },
  {
    url: 'http://bit.ly/3xPowerDiscomPay',
    label: 'Shortened Electricity Payment Link',
    risk: 'HIGH' as const,
    category: 'Shortened Discom Link'
  },
  {
    url: 'https://onlinesbi.sbi/sbijava/osbi_login.html',
    label: 'Official State Bank of India (Safe)',
    risk: 'SAFE' as const,
    category: 'Verified Official Domain'
  }
];

export const DEMO_PRESET_NUMBERS = [
  {
    number: '+91 88902 43110',
    carrier: 'Jio / Telecom West',
    location: 'Surat, Gujarat',
    spamScore: 94,
    reportedCount: 428,
    category: 'Digital Arrest / Cyber Police Impersonation',
    risk: 'CRITICAL' as const,
    summary: 'Reported by 400+ users as fake Mumbai Police Skype extorter.'
  },
  {
    number: '+91 70014 98213',
    carrier: 'Airtel / Telecom East',
    location: 'Kolkata, WB',
    spamScore: 89,
    reportedCount: 194,
    category: 'Electricity Bill Disconnection Scam',
    risk: 'HIGH' as const,
    summary: 'Automated SMS blast sender threatening nighttime power cutoff.'
  },
  {
    number: '1930',
    carrier: 'National Informatics Centre (NIC)',
    location: 'All India',
    spamScore: 0,
    reportedCount: 0,
    category: 'Official National Cyber Crime Helpline',
    risk: 'SAFE' as const,
    summary: 'Official Indian Government Cyber Fraud Helpline. 100% Verified.'
  }
];
