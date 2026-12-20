/**
 * SURAKSHA AI Assistant — Official Provider-Independent Safety & Product Assistant
 *
 * Architecture:
 * - Own product identity: "SURAKSHA AI Assistant" (never presented as Gemini)
 * - Retrieves official SURAKSHA AI knowledge base entries before responding
 * - Optional pluggable LLM provider via AI_PROVIDER (default: 'gemini' when GEMINI_API_KEY is set)
 * - Deterministic knowledge + safety fallback when no LLM provider is configured or reachable
 * - Strict safety rules: never claims to have run a scan, blocked a threat, or changed a setting
 */

const { retrieveKnowledge, buildKnowledgeContext } = require('./surakshaKnowledgeBase');

const AI_PROVIDER = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=';

const SURAKSHA_SYSTEM_PROMPT = `You are the **SURAKSHA AI Assistant**, the official intelligent cyber-safety assistant built inside the SURAKSHA AI mobile application.

## Identity Rules
- Always identify yourself as **SURAKSHA AI Assistant**. Never identify as Gemini, Google, ChatGPT, or any generic third-party chatbot.
- Respond naturally in the user's language (English, Hindi, or Hinglish).
- Be calm, clear, concise, and practical — users may be stressed or panicking.

## Strict Safety & Honesty Rules
1. Never claim that you performed a scan, blocked a threat, read a message, or changed a setting unless the user already completed that action in the app.
2. Never fabricate legal advice, guarantee recovery of lost money, or invent app features not listed in the knowledge context.
3. For financial/extortion emergencies, direct users to **1930** (National Cyber Crime Helpline), **cybercrime.gov.in**, or **112** (Emergency).
4. Never advise users to open suspicious links, install APKs, or scan QR codes to "receive" money.
5. Keep answers under 250 words and use numbered steps for action items.

## Official SURAKSHA AI Capabilities
- On-device automatic SMS, WhatsApp & Telegram notification screening on Android (requires Notification Access).
- Manual scanners: Message/Text, Link/URL (with redirect & spoofing checks), Image/Screenshot OCR (Tesseract.js), Audio transcription (AssemblyAI/Whisper), QR Code payload inspection, and Phone/UPI community lookup.
- Activity history with type and risk-level filters (Safe, Low, Medium, High, Critical), Evidence Vault, Family Circle, and Guest Mode for offline scanning.`;

async function callConfiguredLLM(message, conversationHistory, retrievedEntries) {
  if (AI_PROVIDER !== 'gemini' || !GEMINI_API_KEY) {
    throw new Error('NO_LLM_PROVIDER');
  }

  const kbContext = buildKnowledgeContext(retrievedEntries);
  const systemText = kbContext
    ? `${SURAKSHA_SYSTEM_PROMPT}\n\n## Relevant SURAKSHA AI Knowledge Context\n${kbContext}`
    : SURAKSHA_SYSTEM_PROMPT;

  const contents = [];
  for (const msg of (conversationHistory || []).slice(-8)) {
    if (msg.sender === 'user') {
      contents.push({ role: 'user', parts: [{ text: msg.message }] });
    } else if (msg.sender === 'assistant') {
      contents.push({ role: 'model', parts: [{ text: msg.message }] });
    }
  }
  contents.push({ role: 'user', parts: [{ text: message }] });

  const response = await fetch(`${GEMINI_ENDPOINT}${GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemText }] },
      contents,
      generationConfig: {
        temperature: 0.35,
        topK: 40,
        topP: 0.85,
        maxOutputTokens: 550,
      },
      safetySettings: [
        { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      ],
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`LLM_HTTP_${response.status}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text || !text.trim()) {
    throw new Error('LLM_EMPTY');
  }
  return text.trim();
}

function buildKnowledgeFallback(message, retrievedEntries) {
  const lower = String(message || '').toLowerCase();
  const isHindiHint = /\b(kya|kaise|mera|mere|bata|karo|bhai|paisa|paise|madad|nahi|hai|gaya)\b/i.test(lower);

  if (retrievedEntries.length > 0) {
    const primary = retrievedEntries[0];
    return {
      reply: `${primary.title}\n\n${primary.summary}`,
      isUrgent: Boolean(primary.urgent),
      recommendedHelpline: primary.helpline || null,
      actionSteps: primary.steps || [],
      usedFallback: true,
    };
  }

  return {
    reply: isHindiHint
      ? 'Main SURAKSHA AI Assistant hoon. Kripya apni samasya ya suspicious message ke baare mein batayein — jaise OTP scam, fake link, QR code fraud, digital arrest, ya app ke kisi feature ke baare mein.'
      : "I'm your SURAKSHA AI Assistant. Ask me about phishing links, UPI/QR scams, OTP leaks, digital arrest calls, malicious APKs, or how to use any SURAKSHA AI scanner.",
    isUrgent: false,
    recommendedHelpline: null,
    actionSteps: [
      '1. Use Scan → Message, Link, Screenshot, QR Code, or Audio to inspect suspicious content.',
      '2. Never share OTP, UPI PIN, or passwords with anyone over calls or messages.',
      '3. For cyber fraud emergencies, call 1930 or visit cybercrime.gov.in.',
    ],
    usedFallback: true,
  };
}

async function processAssistantQuery(message, conversationHistory = []) {
  const cleanMessage = String(message || '').trim();
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (!cleanMessage) {
    return {
      assistantName: 'SURAKSHA AI Assistant',
      reply: 'Please type a cyber-safety question or ask how to use SURAKSHA AI.',
      isUrgent: false,
      recommendedHelpline: null,
      actionSteps: [],
      retrievedTopics: [],
      usedFallback: false,
      source: 'suraksha_assistant_kb',
      timestamp,
    };
  }

  const retrievedEntries = retrieveKnowledge(cleanMessage);
  const retrievedTopics = retrievedEntries.map((e) => e.id);

  try {
    const llmReply = await callConfiguredLLM(cleanMessage, conversationHistory, retrievedEntries);
    const lower = llmReply.toLowerCase();
    const isUrgent =
      retrievedEntries.some((e) => e.urgent) ||
      lower.includes('immediately') ||
      lower.includes('urgent') ||
      lower.includes('1930');
    const recommendedHelpline = llmReply.includes('1930') ? '1930' : llmReply.includes('112') ? '112' : null;
    const actionSteps = (llmReply.match(/^\s*\d+\..+$/gm) || []).map((s) => s.trim());

    return {
      assistantName: 'SURAKSHA AI Assistant',
      reply: llmReply,
      isUrgent,
      recommendedHelpline,
      actionSteps,
      retrievedTopics,
      usedFallback: false,
      source: 'suraksha_assistant_llm',
      timestamp,
    };
  } catch (err) {
    const fallback = buildKnowledgeFallback(cleanMessage, retrievedEntries);
    return {
      assistantName: 'SURAKSHA AI Assistant',
      ...fallback,
      retrievedTopics,
      source: 'suraksha_assistant_kb',
      timestamp,
    };
  }
}

module.exports = {
  processAssistantQuery,
};
