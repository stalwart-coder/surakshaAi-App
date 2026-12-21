/**
 * SURAKSHA AI Assistant — Situational, Multilingual, Provider-Independent Digital Safety Assistant
 *
 * - Never responds with a generic identity intro for real safety questions.
 * - Detects Indian scripts (Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada,
 *   Malayalam, Punjabi, Odia, Assamese, Urdu) + Hinglish + English and maintains continuity.
 * - Returns structured guidance, safe suggested responses, and real contextual app actions.
 */

const { retrieveKnowledge, buildKnowledgeContext } = require('./surakshaKnowledgeBase');

const AI_PROVIDER = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-2.0-flash').trim();
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=`;

/**
 * Safe startup configuration validator — NEVER returns or logs the key value.
 */
function getGeminiConfigStatus() {
  if (AI_PROVIDER !== 'gemini') {
    return { provider: AI_PROVIDER, configured: false, keyFormat: 'not_applicable', status: 'disabled' };
  }
  if (!GEMINI_API_KEY) {
    return { provider: 'gemini', configured: false, model: GEMINI_MODEL, keyFormat: 'missing', status: 'fallback_only' };
  }
  const keyFormat = GEMINI_API_KEY.startsWith('AIza')
    ? 'ai_studio_standard'
    : GEMINI_API_KEY.startsWith('AQ.')
    ? 'unexpected_aq_prefix'
    : 'unrecognized_prefix';
  return {
    provider: 'gemini',
    configured: true,
    model: GEMINI_MODEL,
    keyFormat,
    status: keyFormat === 'ai_studio_standard' ? 'configured' : 'verify_key_format',
  };
}

function detectLanguage(text, preferredLang = 'auto') {
  if (preferredLang && preferredLang !== 'auto') {
    return preferredLang;
  }
  const s = String(text || '');
  if (/[\u0980-\u09FF]/.test(s)) return 'bn'; // Bengali / Assamese
  if (/[\u0B80-\u0BFF]/.test(s)) return 'ta'; // Tamil
  if (/[\u0C00-\u0C7F]/.test(s)) return 'te'; // Telugu
  if (/[\u0A80-\u0AFF]/.test(s)) return 'gu'; // Gujarati
  if (/[\u0C80-\u0CFF]/.test(s)) return 'kn'; // Kannada
  if (/[\u0D00-\u0D7F]/.test(s)) return 'ml'; // Malayalam
  if (/[\u0A00-\u0A7F]/.test(s)) return 'pa'; // Punjabi
  if (/[\u0B00-\u0B7F]/.test(s)) return 'or'; // Odia
  if (/[\u0600-\u06FF]/.test(s)) return 'ur'; // Urdu
  if (/[\u0900-\u097F]/.test(s)) return 'hi'; // Hindi / Marathi (Devanagari)
  if (
    /\b(koi|mujhe|mera|meri|mere|dhamki|paisa|paise|kaise|kya|karo|karoon|karna|nahi|hai|ho gaya|ho gya|bata|batao|madad|phone par|account band|kat gaye)\b/i.test(
      s
    )
  ) {
    return 'hi-Latn'; // Hinglish
  }
  return 'en';
}

function isIdentityQuestion(text) {
  return /^\s*(who are you|what are you|introduce yourself|tum kaun ho|aap kaun ho|hi|hello|namaste|hey)\s*[?!.]*\s*$/i.test(
    String(text || '').trim()
  );
}

const SURAKSHA_SYSTEM_PROMPT = `You are **SURAKSHA AI Assistant**, the official digital safety assistant inside the SURAKSHA AI app for Indian users.

## Critical Behavior Rules
1. Answer the user's ACTUAL question immediately. Do NOT introduce yourself unless the user specifically asks who you are or just greets you.
2. Reply in the SAME language the user writes in (English, Hindi, Hinglish, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, or Urdu).
3. For physical danger or active threats, prioritize immediate safety and **112** (Emergency Services).
4. For financial cyber fraud, blackmail, sextortion, or hacked accounts, direct users to **1930** and **cybercrime.gov.in** and remind them to preserve evidence.
5. Provide concrete numbered action steps and, when relevant, a calm safe response they can say or send.
6. Never claim to have run a scan, blocked a threat, or contacted authorities. Never identify as Gemini or any third-party chatbot.
7. Keep responses practical, calm, and under 250 words.`;

async function callConfiguredLLM(message, conversationHistory, retrievedEntries, detectedLang) {
  if (AI_PROVIDER !== 'gemini' || !GEMINI_API_KEY) {
    throw new Error('NO_LLM_PROVIDER');
  }

  const kbContext = buildKnowledgeContext(retrievedEntries);
  const langHint = `\nTarget reply language code: ${detectedLang}`;
  const systemText = kbContext
    ? `${SURAKSHA_SYSTEM_PROMPT}${langHint}\n\n## Relevant Safety Knowledge\n${kbContext}`
    : `${SURAKSHA_SYSTEM_PROMPT}${langHint}`;

  const contents = [];
  for (const msg of (conversationHistory || []).slice(-8)) {
    if (msg.sender === 'user') {
      contents.push({ role: 'user', parts: [{ text: msg.message }] });
    } else if (msg.sender === 'assistant') {
      contents.push({ role: 'model', parts: [{ text: msg.message }] });
    }
  }
  contents.push({ role: 'user', parts: [{ text: message }] });

  let response;
  try {
    response = await fetch(`${GEMINI_ENDPOINT}${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemText }] },
        contents,
        generationConfig: {
          temperature: 0.35,
          topK: 40,
          topP: 0.85,
          maxOutputTokens: 600,
        },
        safetySettings: [
          { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
          { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (networkErr) {
    const err = new Error('NETWORK_TIMEOUT');
    err.code = networkErr?.name === 'TimeoutError' ? 'NETWORK_TIMEOUT' : 'NETWORK_ERROR';
    throw err;
  }

  if (!response.ok) {
    const status = response.status;
    const err = new Error(`LLM_HTTP_${status}`);
    if (status === 401 || status === 403 || status === 400) {
      err.code = 'INVALID_KEY_OR_AUTH';
    } else if (status === 429) {
      err.code = 'QUOTA_EXHAUSTED';
    } else if (status >= 500) {
      err.code = 'MODEL_UNAVAILABLE';
    } else {
      err.code = `LLM_HTTP_${status}`;
    }
    throw err;
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text || !text.trim()) {
    const err = new Error('EMPTY_RESPONSE');
    err.code = 'EMPTY_RESPONSE';
    throw err;
  }
  return text.trim();
}

function buildSituationalFallback(message, retrievedEntries, detectedLang) {
  const useHindi = detectedLang === 'hi' || detectedLang === 'hi-Latn';

  if (retrievedEntries.length > 0) {
    const primary = retrievedEntries[0];
    const summary = useHindi && primary.summaryHi ? primary.summaryHi : primary.summaryEn;
    const steps = useHindi && primary.stepsHi ? primary.stepsHi : primary.stepsEn;
    const followUp = !useHindi && primary.followUpEn ? `\n\n${primary.followUpEn}` : '';

    return {
      reply: `${primary.title}\n\n${summary}${followUp}`,
      isUrgent: Boolean(primary.urgent),
      recommendedHelpline: primary.helpline || null,
      actionSteps: steps || [],
      suggestedResponse: primary.suggestedResponse || null,
      contextualActions: primary.actions || [],
      usedFallback: true,
    };
  }

  // Only introduce identity when the user actually greeted / asked who we are
  if (isIdentityQuestion(message)) {
    return {
      reply: useHindi
        ? 'Main SURAKSHA AI Assistant hoon. Aap mujhse kisi bhi dhamki bhare call, blackmail, hacked account, UPI/OTP scam, phishing link, ya phone security ke baare mein pooch sakte hain.'
        : "I'm your SURAKSHA AI Assistant. Tell me what happened — threatening calls, blackmail, hacked accounts, suspicious links, OTP/UPI fraud, or general phone security — and I'll give you practical next steps.",
      isUrgent: false,
      recommendedHelpline: null,
      actionSteps: [],
      suggestedResponse: null,
      contextualActions: [{ type: 'SCAN_TEXT', label: 'Scan a Message' }],
      usedFallback: true,
    };
  }

  // Never give a generic identity intro for a real safety question
  return {
    reply: useHindi
      ? 'Aapki suraksha sabse pehle hai. Kripya kisi anjaan caller ya link par OTP, PIN, password ya paise share na karein. Agar immediate khatra hai to 112 par call karein, aur online/financial fraud ke liye 1930 ya cybercrime.gov.in par report karein. Aap thoda detail batayein (call, message, money loss, ya hacked account) taaki main exact steps bata sakoon.'
      : 'Your safety comes first. Do not share OTPs, PINs, passwords, or send money to anyone unverified. If there is immediate physical danger, call 112. For online or financial cybercrime, call 1930 or report at cybercrime.gov.in. Tell me briefly whether this involves a threat, hacked account, suspicious link, or payment so I can give you exact steps.',
    isUrgent: false,
    recommendedHelpline: '1930',
    actionSteps: useHindi
      ? [
          '1. Koi OTP, UPI PIN, ya password share na karein.',
          '2. Screenshots, phone numbers aur chat details ko Evidence Vault mein save karein.',
          '3. Urgent help ke liye 112 (physical danger) ya 1930 (cyber fraud) par call karein.',
        ]
      : [
          '1. Do not share OTPs, UPI PINs, or passwords, and pause any payments.',
          '2. Preserve screenshots, phone numbers, URLs, and call times as evidence.',
          '3. Call 112 for physical danger, or 1930 / cybercrime.gov.in for cyber fraud.',
        ],
    suggestedResponse: null,
    contextualActions: [
      { type: 'CALL_1930', label: 'Call 1930' },
      { type: 'OPEN_PORTAL', label: 'cybercrime.gov.in' },
      { type: 'SCAN_TEXT', label: 'Scan Message' },
    ],
    usedFallback: true,
  };
}

async function processAssistantQuery(message, conversationHistory = [], options = {}) {
  const cleanMessage = String(message || '').trim();
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const preferredLang = options?.language || 'auto';

  if (!cleanMessage) {
    return {
      assistantName: 'SURAKSHA AI Assistant',
      reply: 'Please describe your question or safety concern and I will help you with concrete next steps.',
      isUrgent: false,
      recommendedHelpline: null,
      actionSteps: [],
      suggestedResponse: null,
      contextualActions: [],
      detectedLanguage: 'en',
      retrievedTopics: [],
      usedFallback: false,
      source: 'suraksha_assistant_kb',
      timestamp,
    };
  }

  const detectedLanguage = detectLanguage(cleanMessage, preferredLang);
  const retrievedEntries = retrieveKnowledge(cleanMessage);
  const retrievedTopics = retrievedEntries.map((e) => e.id);
  const primary = retrievedEntries[0] || null;

  try {
    const llmReply = await callConfiguredLLM(cleanMessage, conversationHistory, retrievedEntries, detectedLanguage);
    const lower = llmReply.toLowerCase();
    const isUrgent =
      Boolean(primary?.urgent) ||
      lower.includes('immediately') ||
      lower.includes('112') ||
      lower.includes('1930');
    const recommendedHelpline =
      primary?.helpline || (llmReply.includes('112') ? '112' : llmReply.includes('1930') ? '1930' : null);
    const actionSteps = (llmReply.match(/^\s*\d+\..+$/gm) || []).map((s) => s.trim());

    return {
      assistantName: 'SURAKSHA AI Assistant',
      reply: llmReply,
      isUrgent,
      recommendedHelpline,
      actionSteps,
      suggestedResponse: primary?.suggestedResponse || null,
      contextualActions: primary?.actions || [],
      detectedLanguage,
      retrievedTopics,
      usedFallback: false,
      source: 'suraksha_assistant_llm',
      timestamp,
    };
  } catch (llmErr) {
    const reasonCode = llmErr?.code || llmErr?.message || 'LLM_UNAVAILABLE';
    const fallback = buildSituationalFallback(cleanMessage, retrievedEntries, detectedLanguage);
    return {
      assistantName: 'SURAKSHA AI Assistant',
      ...fallback,
      fallbackReason: reasonCode === 'NO_LLM_PROVIDER' ? 'NOT_CONFIGURED' : reasonCode,
      detectedLanguage,
      retrievedTopics,
      source: 'suraksha_assistant_kb',
      timestamp,
    };
  }
}

module.exports = {
  processAssistantQuery,
  detectLanguage,
  getGeminiConfigStatus,
};
