/**
 * SURAKSHA AI Assistant — Situational Digital Safety Knowledge Base
 *
 * Covers threatening calls, online blackmail/sextortion, hacked accounts,
 * unauthorized banking/UPI transactions, malware/APKs, digital arrest,
 * phishing, general phone/account security, and app guidance.
 *
 * Never uses a generic identity intro for real safety questions.
 */

const KNOWLEDGE_ENTRIES = [
  {
    id: 'threatening_call',
    tags: [
      'threat', 'threatening', 'threaten', 'dhamki', 'dhamka', 'harass', 'harassment',
      'abusive', 'kill', 'harm', 'danger', 'scared', 'afraid', 'dar lag', 'warning call',
      'threatening phone', 'calling me and threatening', 'threat over phone', 'threaten me',
    ],
    title: 'Immediate Safety for Threatening Phone Calls',
    urgent: true,
    helpline: '112',
    summaryEn:
      'If there is any risk of immediate physical harm, move to a safe location and call 112 (Emergency Services) right away. Do not argue or confront the caller, and never share money, OTPs, or personal details.',
    summaryHi:
      'Agar turant sharirik khatra hai to surakshit jagah par jaayein aur 112 par call karein. Caller se behas na karein aur koi paisa, OTP ya personal jaankari share na karein.',
    stepsEn: [
      '1. Assess immediate safety — call 112 right away if you feel physically unsafe or threatened.',
      '2. Do not confront, provoke, or stay on the call unnecessarily.',
      '3. Preserve call logs, phone number, time, SMS/WhatsApp screenshots, and any recordings as evidence.',
      '4. Never share OTPs, banking passwords, UPI PINs, or send money under threat.',
      '5. Block the number once safe and report online/financial extortion at cybercrime.gov.in or 1930.',
    ],
    stepsHi: [
      '1. Agar physical danger lage to turant 112 par call karein.',
      '2. Caller se behas na karein aur call par zyada der na rukein.',
      '3. Call logs, number, timing, aur screenshots ko evidence ke taur par save rakhein.',
      '4. Dhamki ke darr se paisa, OTP, PIN ya password bilkul share na karein.',
      '5. Surakshit hone par number block karein aur cybercrime.gov.in ya 1930 par report karein.',
    ],
    suggestedResponse:
      'Do not contact me with threats or demands. I am preserving the details and will report this through the appropriate official channel.',
    actions: [
      { type: 'CALL_112', label: 'Call 112 Emergency' },
      { type: 'CALL_1930', label: 'Call 1930 Cyber Helpline' },
      { type: 'OPEN_PORTAL', label: 'cybercrime.gov.in' },
      { type: 'OPEN_VAULT', label: 'Save Evidence' },
    ],
    followUpEn:
      'Is this threat involving physical harm, money/demands, or online blackmail? Telling me helps narrow down the safest next step.',
  },
  {
    id: 'blackmail_sextortion',
    tags: [
      'blackmail', 'sextortion', 'leak photo', 'leak my photo', 'leak my photos', 'private photo', 'private video',
      'nude', 'intimate', 'morph', 'video leak', 'viral kar', 'photo viral', 'social media leak',
      'extort', 'extortion', 'blakmail', 'blakmel', 'leak', 'photos',
    ],
    title: 'Online Blackmail & Photo/Video Leak Threats',
    urgent: true,
    helpline: '1930',
    summaryEn:
      'Do NOT pay money to blackmailers — paying rarely stops the threats and usually leads to repeated demands. Stop responding, preserve every message and payment handle as evidence, lock down your social accounts, and report immediately.',
    summaryHi:
      'Blackmailer ko bilkul paisa na bhejein — paisa dene se dhamki rukti nahi hai, balki aur maang badhti hai. Reply karna band karein, saare screenshots save karein aur turant report karein.',
    stepsEn: [
      '1. Stop replying and do NOT transfer any money or gift cards.',
      '2. Take screenshots of the profile URL, phone number, chat threats, and any UPI ID/bank account used.',
      '3. Set your Instagram/Facebook/WhatsApp privacy to private and restrict who can see your contacts.',
      '4. Report the incident immediately at cybercrime.gov.in (anonymous reporting available for women/children) or call 1930.',
      '5. Block the account only after saving evidence, and alert a trusted friend or family member if comfortable.',
    ],
    stepsHi: [
      '1. Reply karna band karein aur bilkul paisa transfer na karein.',
      '2. Profile link, phone number, chat screenshots aur UPI ID ko save kar lein.',
      '3. Apne social media accounts ko private kar dein aur unknown contacts ko restrict karein.',
      '4. Turant cybercrime.gov.in par report karein ya 1930 par call karein.',
      '5. Evidence save karne ke baad account block kar dein.',
    ],
    suggestedResponse:
      'I will not send money or comply with threats. I am preserving this conversation as evidence and reporting it to cybercrime authorities.',
    actions: [
      { type: 'CALL_1930', label: 'Call 1930' },
      { type: 'OPEN_PORTAL', label: 'Report on cybercrime.gov.in' },
      { type: 'OPEN_VAULT', label: 'Open Evidence Vault' },
    ],
  },
  {
    id: 'hacked_account',
    tags: [
      'hacked', 'hack', 'whatsapp hacked', 'instagram hacked', 'facebook hacked', 'gmail hacked',
      'email hacked', 'account hacked', 'compromised', 'takeover', 'logged out', 'unknown login',
      'someone else using', 'sim swap', 'account chori', 'hack ho gaya', 'hack ho gya',
    ],
    title: 'Recovering a Hacked WhatsApp, Social Media, or Email Account',
    urgent: true,
    helpline: '1930',
    summaryEn:
      'Act immediately to lock out the attacker before they message your contacts for money or reset your banking passwords.',
    summaryHi:
      'Turant action lein taaki attacker aapke contacts se paisa na maang sake ya banking passwords reset na kar sake.',
    stepsEn: [
      '1. For WhatsApp: Re-verify your number in the official WhatsApp app, check Settings → Linked Devices and log out unknown devices, then turn ON Two-Step Verification.',
      '2. For Gmail/Instagram/Facebook: Change your password immediately, sign out of all active sessions, and enable Two-Factor Authentication (2FA).',
      '3. Warn close family/friends via phone call or another app so they do not send money to messages sent from your hacked account.',
      '4. If your phone lost mobile signal suddenly (possible SIM swap), contact your telecom operator immediately.',
      '5. Report impersonation or financial loss at cybercrime.gov.in or call 1930.',
    ],
    stepsHi: [
      '1. WhatsApp ke liye: Official app mein apna number dobara verify karein, Linked Devices se unknown sessions hatayein aur Two-Step Verification ON karein.',
      '2. Gmail/Instagram/Facebook: Turant password badlein, saare active devices se logout karein aur 2FA ON karein.',
      '3. Family aur doston ko call karke bata dein ki agar koi paise maange to na bhejein.',
      '4. Agar SIM network achanak chala gaya hai to apne telecom operator se turant contact karein.',
      '5. Financial loss ya impersonation ho to 1930 ya cybercrime.gov.in par report karein.',
    ],
    actions: [
      { type: 'OPEN_PORTAL', label: 'cybercrime.gov.in' },
      { type: 'CALL_1930', label: 'Call 1930' },
      { type: 'OPEN_VAULT', label: 'Save Evidence' },
    ],
  },
  {
    id: 'unauthorized_transaction',
    tags: [
      'unauthorized', 'unauthorised', 'money deducted', 'transferred money', 'lost money',
      'fraud transaction', 'debited', 'scammed money', 'paise kat', 'paise chale gaye',
      'account se paise', 'bank fraud', 'upi fraud', 'money stolen', 'cheated',
    ],
    title: 'Unauthorized Bank / UPI Transaction — Immediate Freeze Steps',
    urgent: true,
    helpline: '1930',
    summaryEn:
      'Time is critical for financial cyber fraud. Calling 1930 and your bank within the first few hours improves the chance of freezing stolen funds before withdrawal.',
    summaryHi:
      'Financial fraud mein pehle kuch ghante bahut zaroori hote hain. Turant 1930 aur apne bank ko call karein taaki paise freeze karne ka chance badh sake.',
    stepsEn: [
      '1. Call 1930 (National Cyber Financial Fraud Helpline) immediately with the transaction UTR/reference number.',
      '2. Call your bank emergency fraud helpline to block your card, UPI, and netbanking.',
      '3. File the complaint on cybercrime.gov.in and save the acknowledgement number.',
      '4. Save SMS alerts, bank statement screenshots, and suspect UPI IDs/numbers inside Evidence Vault.',
      '5. Ignore any caller promising to "reverse" the transaction for an OTP or fee.',
    ],
    stepsHi: [
      '1. Transaction UTR/reference number ke saath turant 1930 par call karein.',
      '2. Apne bank ki official fraud helpline par call karke card, UPI aur netbanking block karwayein.',
      '3. cybercrime.gov.in par complaint darj karein aur acknowledgement number save rakhein.',
      '4. Bank SMS, screenshots aur suspect UPI ID ko Evidence Vault mein save karein.',
      '5. Refund ke naam par OTP ya fee maangne wale calls ko ignore karein.',
    ],
    actions: [
      { type: 'CALL_1930', label: 'Call 1930 Now' },
      { type: 'OPEN_PORTAL', label: 'cybercrime.gov.in' },
      { type: 'OPEN_SOS', label: 'Bank Freeze Helplines' },
      { type: 'OPEN_VAULT', label: 'Save Evidence' },
    ],
  },
  {
    id: 'otp_scams',
    tags: [
      'otp', 'pin', 'cvv', 'password', 'shared my otp', 'share kiya', 'bata diya', 'de diya',
      'upi pin', 'accidentally shared', 'gave otp',
    ],
    title: 'OTP / UPI PIN Shared — Containment Steps',
    urgent: true,
    helpline: '1930',
    summaryEn:
      'If you shared an OTP, UPI PIN, CVV, or banking password with an unverified person, block payment access immediately and monitor your account.',
    summaryHi:
      'Agar aapne galti se OTP, UPI PIN, CVV ya password share kar diya hai to turant card/UPI block karein aur account check karein.',
    stepsEn: [
      '1. Open your official bank app right away and temporarily block your card and disable UPI/online transactions.',
      '2. Change your banking/email passwords from a trusted device.',
      '3. Call 1930 and file a complaint at cybercrime.gov.in if any money was deducted.',
      '4. Do NOT answer follow-up calls asking for a "cancellation" or "refund" OTP.',
    ],
    stepsHi: [
      '1. Apni official bank app mein jakar card aur UPI ko turant block karein.',
      '2. Surakshit device se banking aur email password badal dein.',
      '3. Agar paisa kata hai to 1930 par call karein aur cybercrime.gov.in par complaint karein.',
      '4. Cancellation ya refund OTP maangne wale calls ka jawab na dein.',
    ],
    suggestedResponse:
      'I will not share any OTP, PIN, or password. I will contact my bank directly through its official channel.',
    actions: [
      { type: 'CALL_1930', label: 'Call 1930' },
      { type: 'OPEN_SOS', label: 'Bank Freeze Numbers' },
      { type: 'OPEN_PORTAL', label: 'cybercrime.gov.in' },
    ],
  },
  {
    id: 'digital_arrest',
    tags: [
      'digital arrest', 'cbi', 'police', 'ed office', 'customs', 'narcotics', 'video call',
      'skype', 'warrant', 'arrest', 'money laundering', 'parcel seized', 'fedex', 'dhl', 'trai',
    ],
    title: 'Digital Arrest & Fake Police/Customs Calls',
    urgent: true,
    helpline: '1930',
    summaryEn:
      'Real Indian Police, CBI, ED, Customs, and Courts NEVER conduct "digital arrests", video interrogations, or demand security deposits over WhatsApp or Skype.',
    summaryHi:
      'Asli Police, CBI, ED, Customs ya Court kabhi bhi WhatsApp/Skype par "digital arrest" nahi karte aur na hi verification ke naam par paise maangte hain.',
    stepsEn: [
      '1. Disconnect the call or video call immediately.',
      '2. Do NOT transfer any "verification" or "clearance" deposit.',
      '3. Inform a family member immediately so you are not isolated.',
      '4. Report the caller at cybercrime.gov.in or call 1930.',
    ],
    stepsHi: [
      '1. Call ya video call turant cut kar dein.',
      '2. Verification ya clearance ke naam par koi paisa transfer na karein.',
      '3. Turant kisi family member ko batayein.',
      '4. Caller ko cybercrime.gov.in ya 1930 par report karein.',
    ],
    suggestedResponse:
      'I will not make payments or share personal information based on an unsolicited call. I will verify this independently through official channels.',
    actions: [
      { type: 'CALL_1930', label: 'Call 1930' },
      { type: 'OPEN_PORTAL', label: 'cybercrime.gov.in' },
      { type: 'OPEN_SOS', label: 'Emergency Help' },
    ],
  },
  {
    id: 'malware_apk',
    tags: [
      'apk', 'suspicious apk', 'installed apk', 'anydesk', 'teamviewer', 'quicksupport',
      'malware', 'spyware', 'virus', 'remote access', 'screen share', 'installed app',
      'downloaded file', 'rto challan', 'wedding card apk',
    ],
    title: 'Suspicious APK or Remote-Access App Installed',
    urgent: true,
    helpline: '1930',
    summaryEn:
      'Unknown `.apk` files and remote-access apps (AnyDesk, QuickSupport, TeamViewer) can read your SMS OTPs and control banking apps. Disconnect immediately.',
    summaryHi:
      'Anjaan `.apk` files ya screen-sharing apps (AnyDesk/QuickSupport) aapke OTP padh sakte hain aur phone control kar sakte hain. Turant internet band karein.',
    stepsEn: [
      '1. Turn ON Airplane Mode immediately to stop remote access and SMS forwarding.',
      '2. Go to Android Settings → Apps and uninstall the suspicious APK or remote-access app.',
      '3. Review Settings → Privacy → Permission Manager and revoke SMS, Accessibility, and Device Admin permissions from unknown apps.',
      '4. Change banking and email passwords from a separate, clean device.',
      '5. Call 1930 immediately if you notice unauthorized transactions.',
    ],
    stepsHi: [
      '1. Turant Airplane Mode ON karein taaki remote access ruk jaaye.',
      '2. Settings → Apps mein jaakar suspicious APK ya AnyDesk/QuickSupport uninstall karein.',
      '3. Unknown apps se SMS aur Accessibility permissions hata dein.',
      '4. Doosre safe device se banking aur email passwords badal dein.',
      '5. Agar unauthorized transaction hua ho to turant 1930 par call karein.',
    ],
    actions: [
      { type: 'CALL_1930', label: 'Call 1930' },
      { type: 'OPEN_SOS', label: 'Emergency Help' },
    ],
  },
  {
    id: 'phishing_links',
    tags: [
      'link', 'url', 'phishing', 'website', 'click', 'clicked', 'kyc', 'sbi', 'hdfc', 'icici',
      'fake site', 'shortened link', 'bit.ly', 'tinyurl', 'suspicious link',
    ],
    title: 'Suspicious Links & Phishing Websites',
    urgent: false,
    helpline: '1930',
    summaryEn:
      'Phishing links imitate banks or government sites using lookalike domains, URL shorteners, raw IP addresses, or disposable extensions (.top, .xyz). Never enter credentials after clicking one.',
    summaryHi:
      'Phishing links nakli bank ya government website ki tarah dikhti hain. In par login details, OTP ya card number kabhi na daalein.',
    stepsEn: [
      '1. Paste the URL into SURAKSHA AI → Scan → Link to inspect spoofing, redirects, and risk indicators without opening it.',
      '2. If you already opened it and entered a password or card info, change your password immediately and contact your bank.',
      '3. Do not download any file from the link.',
    ],
    stepsHi: [
      '1. Link ko khole bina SURAKSHA AI → Scan → Link mein paste karke check karein.',
      '2. Agar password ya card details daal di hain to turant password badlein aur bank ko call karein.',
      '3. Us link se koi file ya APK download na karein.',
    ],
    actions: [
      { type: 'SCAN_LINK', label: 'Check Link Now' },
      { type: 'SCAN_TEXT', label: 'Scan Message' },
    ],
  },
  {
    id: 'qr_scams',
    tags: ['qr', 'qr code', 'scan qr', 'upi qr', 'refund qr', 'olx', 'receive money'],
    title: 'QR Code & UPI Collect Scams',
    urgent: true,
    helpline: '1930',
    summaryEn:
      'Scanning a QR code or entering a UPI PIN ONLY sends money — it NEVER receives money or refunds.',
    summaryHi:
      'QR code scan karne ya UPI PIN daalne se paise SIRF katte hain — receive kabhi nahi hote.',
    stepsEn: [
      '1. Do not scan any QR code sent to "receive" a refund, prize, or OLX payment.',
      '2. Inspect decoded QR links or UPI IDs safely using Scan → QR Code.',
      '3. If money was already debited, call 1930 immediately.',
    ],
    stepsHi: [
      '1. Refund ya OLX payment receive karne ke liye koi QR code scan na karein.',
      '2. Scan → QR Code se QR link ya UPI ID ko pehle check karein.',
      '3. Agar paisa kat gaya ho to turant 1930 par call karein.',
    ],
    actions: [
      { type: 'CALL_1930', label: 'Call 1930' },
      { type: 'OPEN_SOS', label: 'Emergency Help' },
    ],
  },
  {
    id: 'phone_security',
    tags: [
      'secure my phone', 'protect my phone', 'protect phone', 'phone safety', 'privacy',
      '2fa', 'two factor', 'two-factor', 'wifi', 'wi-fi', 'children', 'kids', 'safe online',
      'tips', 'how to stay safe', 'security tips',
    ],
    title: 'How to Secure Your Phone & Online Accounts',
    urgent: false,
    helpline: null,
    summaryEn:
      'A few practical settings dramatically reduce your risk of account takeover, malware, and financial fraud.',
    summaryHi:
      'Kuch aasaan settings se aap apna phone aur online accounts kaafi had tak surakshit rakh sakte hain.',
    stepsEn: [
      '1. Keep Android OS and Google Play Protect updated, and avoid installing `.apk` files from outside the Play Store.',
      '2. Turn ON Two-Factor Authentication (2FA) on Gmail, WhatsApp, Instagram, and banking apps.',
      '3. Use a strong screen lock PIN/biometric and enable SURAKSHA AI Automatic Protection on the Home screen.',
      '4. Never share OTPs, UPI PINs, or screen-sharing codes on unsolicited calls.',
      '5. Avoid doing banking transactions on open public Wi-Fi without trusted encryption.',
    ],
    stepsHi: [
      '1. Android aur Google Play Protect ko updated rakhein, aur Play Store ke bahar se APK install na karein.',
      '2. Gmail, WhatsApp, Instagram aur banking apps par 2FA ON rakhein.',
      '3. Strong screen lock lagayein aur Home screen par Automatic Protection ON rakhein.',
      '4. Anjaan calls par OTP, UPI PIN ya screen-share code kabhi na dein.',
      '5. Public Wi-Fi par banking transactions se bachein.',
    ],
    actions: [{ type: 'SCAN_TEXT', label: 'Scan a Message' }],
  },
  {
    id: 'demand_money_scam',
    tags: [
      'demanding money', 'asking for money', 'force me to pay', 'pay money', 'paise maang',
      'loan scam', 'job scam', 'investment scam', 'electricity', 'bijli', 'power cut', 'courier',
      'lottery', 'kbc', 'shopping fraud', 'romance scam', 'crypto',
    ],
    title: 'Suspicious Money Demands & Common Fraud Traps',
    urgent: false,
    helpline: '1930',
    summaryEn:
      'Scammers create urgency around bills, jobs, loans, parcels, or fake emergencies to push quick UPI transfers. Always pause and verify through an independent official source before paying.',
    summaryHi:
      'Scammers bijli bill, job, loan, parcel ya fake emergency ka darr dikha kar jaldi paisa maangte hain. Pay karne se pehle hamesha official source se verify karein.',
    stepsEn: [
      '1. Never transfer money to a personal UPI ID or mobile number provided over an unsolicited call/SMS.',
      '2. Check bills, loans, jobs, or orders only inside the official company app or website.',
      '3. Use SURAKSHA AI → Scan to inspect the message, link, UPI ID, or screenshot.',
      '4. If pressured or defrauded, call 1930 or report at cybercrime.gov.in.',
    ],
    stepsHi: [
      '1. Anjaan call/SMS mein diye gaye personal UPI ID par kabhi paisa na bhejein.',
      '2. Bill, job, loan ya order ko sirf official app/website par check karein.',
      '3. SURAKSHA AI → Scan mein message, link, UPI ID ya screenshot check karein.',
      '4. Fraud hone par 1930 par call karein ya cybercrime.gov.in par report karein.',
    ],
    actions: [
      { type: 'SCAN_TEXT', label: 'Scan Message' },
      { type: 'CALL_1930', label: 'Call 1930' },
      { type: 'OPEN_PORTAL', label: 'cybercrime.gov.in' },
    ],
  },
  {
    id: 'about_app',
    tags: [
      'what is suraksha', 'how to use', 'features', 'app guide', 'suraksha ai',
      'who are you', 'tum kaun ho', 'aap kaun ho', 'what can you do',
    ],
    title: 'SURAKSHA AI Features & How to Use It',
    urgent: false,
    helpline: null,
    summaryEn:
      'SURAKSHA AI helps you detect cyber fraud across SMS, WhatsApp/Telegram notifications, links, QR codes, screenshots, audio recordings, and suspicious calls.',
    summaryHi:
      'SURAKSHA AI aapko SMS, WhatsApp/Telegram notifications, links, QR codes, screenshots, audio aur suspicious calls mein fraud pehchanne mein madad karta hai.',
    stepsEn: [
      '1. Home — Toggle Automatic Protection ON/OFF, view real device permission status, and access quick scans.',
      '2. Scan — Inspect Messages, Links, Screenshots (OCR), QR Codes, Audio files, Live Call Guard & AI Call Companion.',
      '3. Activity — Search and filter past scans by type and risk level.',
      '4. Protection — Manage Notification Access, SMS, and Microphone permissions.',
      '5. Profile — Access SURAKSHA AI Assistant, App Updates & Version, Language, Theme, and Evidence Vault.',
    ],
    stepsHi: [
      '1. Home — Automatic Protection ON/OFF karein aur real protection status dekhein.',
      '2. Scan — Message, Link, Screenshot, QR, Audio, Live Call Guard aur AI Call Companion use karein.',
      '3. Activity — Purane scans search aur filter karein.',
      '4. Protection — Notification Access aur SMS/Mic permissions manage karein.',
      '5. Profile — SURAKSHA AI Assistant, App Updates & Version, Language, Theme aur Evidence Vault.',
    ],
    actions: [{ type: 'OPEN_SOS', label: 'Emergency Help' }],
  },
];

function retrieveKnowledge(query) {
  const lower = String(query || '').toLowerCase();
  if (!lower.trim()) return [];

  const scored = KNOWLEDGE_ENTRIES.map((entry) => {
    let score = 0;
    for (const tag of entry.tags) {
      if (lower.includes(tag)) {
        score += tag.includes(' ') ? 4 : 2;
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
    .map((e) => `### ${e.title}\n${e.summaryEn}\n${e.stepsEn.join('\n')}`)
    .join('\n\n');
}

module.exports = {
  KNOWLEDGE_ENTRIES,
  retrieveKnowledge,
  buildKnowledgeContext,
};
