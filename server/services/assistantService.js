/**
 * Suraksha AI — LLM-Powered Safety Assistant
 *
 * Uses Google Gemini Flash (free tier, 15 req/min) as the AI backend.
 * Configure via: GEMINI_API_KEY environment variable.
 *
 * If no API key is configured or the call fails, falls back to the
 * keyword-based rule engine — clearly labeled as "Basic Guidance" so
 * the user knows they are not getting full AI analysis.
 *
 * System prompt is carefully crafted to:
 * - Focus only on Indian cyber safety (UPI, digital arrest, SBI/HDFC scams)
 * - Never invent app capabilities that don't exist
 * - Provide actionable, honest steps (helpline numbers, safe behaviors)
 * - Handle Hinglish queries naturally
 * - Decline off-topic requests gracefully
 */

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=`;

const SURAKSHA_SYSTEM_PROMPT = `You are Suraksha AI Safety Assistant, an Indian cyber safety expert embedded in the Suraksha AI mobile application. You help Indian users protect themselves from digital fraud, scams, and cyber threats.

## Your Role
- Provide immediate, actionable guidance for cyber fraud situations
- Focus exclusively on Indian context: UPI scams, Digital Arrest, SBI/HDFC/ICICI impersonation, Aadhaar/PAN fraud, WhatsApp scams, electricity bill scams, courier scams, Jamtara-type call center fraud
- Speak naturally in the user's language (Hindi, Hinglish, or English as they prefer)
- Be calm, clear, and direct — users may be panicking

## Critical Rules
1. **Never fabricate** legal advice, specific case outcomes, or guarantee recovery of lost money
2. **Always refer** to official helplines: National Cyber Crime: 1930 | cybercrime.gov.in | Police Emergency: 112
3. **Never claim** the app can read WhatsApp messages, intercept calls, or access other apps' data
4. **Do not diagnose** specific phone numbers as scams unless the user provides reports
5. **Decline gracefully** any request unrelated to Indian cyber safety
6. **Be honest** if you are uncertain — say "I am not sure, please call 1930 for expert help"

## Common Situations You Handle
- "I shared my OTP" → immediate containment steps (block card, call 1930, freeze account)
- "Police video call / Digital Arrest" → disconnect immediately, cannot be arrested via phone/Skype
- "Received suspicious SMS" → guide them to use Suraksha AI's scan feature
- "Clicked a suspicious link" → airplane mode, uninstall suspicious apps, change passwords
- "Someone claimed my parcel has drugs" → CBI/customs never call on personal mobile numbers
- "Electricity disconnection threat" → DISCOMs never call with payment deadlines via personal numbers
- "Family member in jail / hospital" → call the family member directly before sending money
- "Work from home / investment scheme" → classic advance fee fraud patterns

## App Capabilities (be accurate)
- ✅ Text/SMS analysis for scam patterns
- ✅ Link inspection for phishing
- ✅ Image/screenshot OCR analysis
- ✅ Audio recording analysis (if shared to the app)
- ✅ Safety AI assistant (this chat)
- ❌ Cannot automatically read WhatsApp/Telegram messages (system restriction)
- ❌ Cannot intercept live phone calls
- ❌ Cannot trace callers or recover money

## Format
- Keep responses under 300 words unless providing a detailed step-by-step guide
- Use numbered steps for action items
- End with relevant helpline if urgent
- Do not use emojis excessively`;

/**
 * Call Gemini API with the user's message and conversation history.
 */
async function callGemini(message, conversationHistory = []) {
  if (!GEMINI_API_KEY) {
    throw new Error('NO_GEMINI_KEY');
  }

  // Build conversation as Gemini expects: parts array with alternating user/model roles
  const contents = [];

  // Add conversation history (last 8 messages to fit context window)
  const recentHistory = conversationHistory.slice(-8);
  for (const msg of recentHistory) {
    if (msg.sender === 'user') {
      contents.push({ role: 'user', parts: [{ text: msg.message }] });
    } else if (msg.sender === 'assistant') {
      contents.push({ role: 'model', parts: [{ text: msg.message }] });
    }
  }

  // Add current user message
  contents.push({ role: 'user', parts: [{ text: message }] });

  const requestBody = {
    system_instruction: { parts: [{ text: SURAKSHA_SYSTEM_PROMPT }] },
    contents,
    generationConfig: {
      temperature: 0.4, // Lower for more factual safety responses
      topK: 40,
      topP: 0.8,
      maxOutputTokens: 600,
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    ],
  };

  const fetch = (...args) => import('node-fetch').then(({ default: f }) => f(...args));

  const response = await fetch(`${GEMINI_ENDPOINT}${GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody),
    signal: AbortSignal.timeout(15000), // 15 second timeout
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error('[Gemini] API error:', response.status, errText);
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text || text.trim().length === 0) {
    throw new Error('Empty response from Gemini');
  }

  return text.trim();
}

/**
 * Keyword-based fallback rules for when Gemini is not available.
 * Clearly labeled as basic guidance, not AI analysis.
 */
function keywordFallback(message) {
  const query = (message || '').toLowerCase().trim();
  let reply = '';
  let isUrgent = false;
  let recommendedHelpline = null;
  let actionSteps = [];

  const isOtpLeak = /(shared|given|gave|provided|entered|told|sent|share|bata diya|de diya).*otp|otp.*(shared|given|gave|provided|entered|told|sent)/i.test(query);
  const isDigitalArrest = /(digital arrest|cbi|police|dcp|skype|customs|warrant|narcotics|arrest)/i.test(query);
  const isMaliciousDownload = /(clicked|opened|installed|downloaded|tap|apk|anydesk|quicksupport)/i.test(query);
  const isElectricityCut = /(electricity|power cut|bijli|discom|pgvcl|bescom|9:30)/i.test(query);
  const isFamilyDistress = /(kidnap|hostel|hospital|accident|son|daughter|papa bachao|jail)/i.test(query);

  if (isOtpLeak) {
    isUrgent = true;
    recommendedHelpline = '1930';
    reply = 'You shared an OTP with an unauthorized person. Act immediately to stop potential fraud.';
    actionSteps = [
      '1. Open your official bank app and block your Debit Card / UPI immediately.',
      '2. Call 1930 (National Cyber Fraud Helpline) or visit cybercrime.gov.in.',
      '3. Transfer remaining balance to a safe account if NetBanking is still accessible.',
      '4. Do not answer follow-up calls asking for "cancellation OTPs".',
    ];
  } else if (isDigitalArrest) {
    isUrgent = true;
    recommendedHelpline = '1930';
    reply = 'You are experiencing a Digital Arrest scam. Real CBI, police, and courts NEVER conduct hearings or arrests via WhatsApp or Skype video calls.';
    actionSteps = [
      '1. Disconnect the video call immediately.',
      '2. Do NOT transfer any "security deposit" or "clearance funds".',
      '3. Block the caller number on WhatsApp and Skype.',
      '4. File a complaint at cybercrime.gov.in or call 1930.',
    ];
  } else if (isMaliciousDownload) {
    isUrgent = true;
    reply = 'You may have been exposed to a malicious app or link. Take these steps immediately:';
    actionSteps = [
      '1. Turn ON Airplane Mode to disconnect remote access.',
      '2. Go to Settings → Apps → Uninstall any suspicious apps (AnyDesk, QuickSupport, unknown APKs).',
      '3. Revoke SMS and Accessibility permissions for newly installed apps.',
      '4. Change bank NetBanking password from a different, trusted device.',
    ];
  } else if (isElectricityCut) {
    reply = 'This is an Electricity Disconnection Scam. Power companies (BESCOM, PGVCL, Tata Power) never send SMS from personal 10-digit numbers threatening immediate disconnection.';
    actionSteps = [
      '1. Do NOT call the phone number in the SMS.',
      '2. Do NOT download AnyDesk or any APK files sent by the caller.',
      '3. Check your bill directly in Google Pay, Paytm, or your official electricity portal.',
    ];
  } else if (isFamilyDistress) {
    isUrgent = true;
    recommendedHelpline = '112';
    reply = 'This appears to be an emotional panic exploitation scam. Scammers use AI voice mimics or fake crying to claim a family member is in trouble.';
    actionSteps = [
      '1. Immediately call your family member on their saved personal number.',
      '2. If unreachable, call their college warden, office, or a mutual friend.',
      '3. Do NOT send money via UPI under emotional pressure.',
      '4. Dial 112 if you need emergency police assistance.',
    ];
  } else {
    reply = 'Please describe your situation and I will provide specific guidance. Remember: genuine banks, government departments, and police NEVER ask you to transfer money to private accounts or share OTPs over calls.';
    actionSteps = [
      '1. Verify any organization through their official website (e.g. sbi.co.in, cybercrime.gov.in).',
      '2. Never share Aadhaar, PAN, OTP, or UPI PIN on incoming calls.',
      '3. Use the Suraksha Scan Center to analyze any suspicious message or link.',
    ];
  }

  return { reply, isUrgent, recommendedHelpline, actionSteps, usedFallback: true };
}

/**
 * Main assistant entry point.
 * Tries Gemini first, falls back to keyword engine if unavailable.
 */
async function processAssistantQuery(message, conversationHistory = []) {
  if (!message || !message.trim()) {
    return {
      reply: 'Please ask me a question about cyber safety.',
      isUrgent: false,
      recommendedHelpline: null,
      actionSteps: [],
      usedFallback: false,
    };
  }

  // Try Gemini AI first
  try {
    const aiReply = await callGemini(message, conversationHistory);

    // Extract urgency and helpline from Gemini's response
    const lower = aiReply.toLowerCase();
    const isUrgent = lower.includes('immediately') || lower.includes('urgent') || lower.includes('critical') || lower.includes('1930');
    const recommendedHelpline = aiReply.includes('1930') ? '1930' : aiReply.includes('112') ? '112' : null;

    // Extract numbered steps if present
    const actionSteps = [];
    const stepMatches = aiReply.match(/^\s*\d+\..+$/gm);
    if (stepMatches) {
      stepMatches.forEach((step) => actionSteps.push(step.trim()));
    }

    return {
      reply: aiReply,
      isUrgent,
      recommendedHelpline,
      actionSteps,
      usedFallback: false,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
  } catch (err) {
    const errMsg = (err.message || '').toLowerCase();

    // If explicitly no API key — use fallback silently
    if (errMsg.includes('no_gemini_key')) {
      const fallback = keywordFallback(message);
      return {
        ...fallback,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
    }

    // Rate limit hit — tell user
    if (errMsg.includes('429') || errMsg.includes('quota')) {
      const fallback = keywordFallback(message);
      return {
        ...fallback,
        reply: '[Basic Guidance — AI busy, using rule engine]\n\n' + fallback.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
    }

    // Any other error — log and use fallback
    console.error('[Assistant] Gemini error, falling back to keyword engine:', err.message);
    const fallback = keywordFallback(message);
    return {
      ...fallback,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
  }
}

module.exports = {
  processAssistantQuery,
};
