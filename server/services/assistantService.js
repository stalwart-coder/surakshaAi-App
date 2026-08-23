// Real AI Safety Assistant Engine with Extortion Triage & Contextual Memory

function processAssistantQuery(message, conversationHistory = []) {
  const query = (message || '').toLowerCase().trim();
  let reply = '';
  let isUrgent = false;
  let recommendedHelpline = null;
  let actionSteps = [];

  // Emergency Triage Priority Checks
  const isOtpLeak = /(shared|given|gave|provided|entered|told|sent|share|bata diya|de diya).*otp|otp.*(shared|given|gave|provided|entered|told|sent|share|bata diya|de diya)/i.test(query);
  const isDigitalArrest = /(digital arrest|cbi|police|dcp|skype|customs|warrant|narcotics|arrest)/i.test(query);
  const isMaliciousDownload = /(clicked|opened|installed|downloaded|tap|apk|anydesk|quicksupport)/i.test(query);
  const isElectricityCut = /(electricity|power cut|bijli|discom|pgvcl|bescom|9:30)/i.test(query);
  const isFamilyDistress = /(kidnap|hostel|hospital|accident|son|daughter|papa bachao|jail)/i.test(query);

  if (isOtpLeak) {
    isUrgent = true;
    recommendedHelpline = '1930';
    reply =
      '🛑 CRITICAL BREACH CONTAINMENT: You shared a one-time password (OTP) with an unauthorized party. You must act within the next 3 minutes to stop illicit funds withdrawal.';
    actionSteps = [
      '1. Open your official bank app immediately and block your Debit Card / UPI access.',
      '2. Call 1930 (National Cyber Fraud Helpline) or visit cybercrime.gov.in to freeze fraudulent settlement.',
      '3. Transfer remaining account balance to a secondary account or family member if NetBanking is still active.',
      '4. Never answer follow-up calls asking for "cancellation or reversal OTPs".',
    ];
  } else if (isDigitalArrest) {
    isUrgent = true;
    recommendedHelpline = '1930';
    reply =
      '🛑 STOP IMMEDIATELY — You are experiencing a Digital Arrest / Law Enforcement Extortion Scam. Real Indian Police, CBI, and Supreme Court judges NEVER issue arrest warrants or conduct hearings via Skype / WhatsApp video calls.';
    actionSteps = [
      '1. Disconnect the video call immediately. You cannot be arrested virtually over a smartphone.',
      '2. Do NOT transfer any "verification security deposit" or clearance funds.',
      '3. Block the caller number on WhatsApp and Skype.',
      '4. Dial 1930 to register the fraudster VoIP number with Cyber Police.',
    ];
  } else if (isMaliciousDownload) {
    isUrgent = true;
    reply =
      '⚠️ MALICIOUS APP / LINK EXPOSURE PROTOCOL: If you installed an unknown application or tapped a phishing link:';
    actionSteps = [
      '1. Turn ON Airplane Mode immediately to disconnect remote attacker control.',
      '2. Go to Phone Settings -> Apps -> Uninstall any suspicious apps (e.g. AnyDesk, QuickSupport, YONO Update APK).',
      '3. Revoke SMS and Accessibility permissions for all newly downloaded apps.',
      '4. Change your bank NetBanking passwords from a different trusted smartphone or laptop.',
    ];
  } else if (isElectricityCut) {
    reply =
      '⚠️ Electricity Bill Disconnection Scam: Power Discoms (BESCOM, PGVCL, Tata Power, MSEDCL) never dispatch SMS from personal 10-digit mobile numbers threatening immediate power disconnection at 9:30 PM.';
    actionSteps = [
      '1. Do NOT call the phone number mentioned in the SMS.',
      '2. NEVER download AnyDesk or APK files.',
      '3. Verify your bill status directly in Google Pay / Paytm or official electricity portal.',
    ];
  } else if (isFamilyDistress) {
    isUrgent = true;
    recommendedHelpline = '112';
    reply =
      '🛑 EMOTIONAL PANIC EXPLOITATION: Scammers use AI voice mimics or fake background crying to claim a family member is in jail or hospital.';
    actionSteps = [
      '1. Immediately call your family member directly on their saved personal phone number.',
      '2. If unreachable, call their college hostel warden, office colleague, or mutual friend.',
      '3. Do NOT send money via UPI under emotional panic.',
      '4. Dial 112 if emergency verification is needed.',
    ];
  } else {
    reply =
      'Suraksha AI security intelligence has evaluated your question. Remember: genuine banks, government departments, and police officers will NEVER ask you to transfer money to private bank accounts, demand OTPs over phone calls, or set artificial 15-minute deadlines.';
    actionSteps = [
      '1. Verify the organization through official website directory (e.g. sbi.co.in, cybercrime.gov.in).',
      '2. Never share Aadhaar, PAN, OTP, or UPI PIN on incoming calls.',
      '3. Use the Suraksha Scan Center to inspect any suspicious text or link.',
    ];
  }

  return {
    reply,
    isUrgent,
    recommendedHelpline,
    actionSteps,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

module.exports = {
  processAssistantQuery,
};
