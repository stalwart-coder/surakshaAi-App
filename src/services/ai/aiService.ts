export interface AssistantResponse {
  reply: string;
  isUrgent: boolean;
  recommendedHelpline?: string | null;
  actionSteps: string[];
  timestamp: string;
}

// In React Native mobile, use machine local IP or localhost
const BACKEND_URLS = [
  'http://localhost:4000/api/ai/assistant',
  'http://192.168.29.111:4000/api/ai/assistant',
];

export async function askSurakshaAssistant(
  message: string,
  language: string = 'en',
  history: Array<{ sender: string; text: string }> = []
): Promise<AssistantResponse> {
  // Try calling backend API
  for (const url of BACKEND_URLS) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, language, history }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        return {
          reply: data.reply,
          isUrgent: !!data.isUrgent,
          recommendedHelpline: data.recommendedHelpline || null,
          actionSteps: data.actionSteps || [],
          timestamp: data.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
      }
    } catch (e) {
      // Continue to next URL / fallback
    }
  }

  // Resilient On-Device AI Heuristic Fallback
  return generateOfflineAssistantReply(message);
}

function generateOfflineAssistantReply(query: string): AssistantResponse {
  const lower = query.toLowerCase();
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (lower.includes('otp') && (lower.includes('shared') || lower.includes('given') || lower.includes('gave'))) {
    return {
      reply: 'Urgent: Do not share any further codes. Freeze compromised cards or payment accounts immediately.',
      isUrgent: true,
      recommendedHelpline: '1930',
      actionSteps: [
        '1. Open your official bank app and immediately block NetBanking and Debit Cards.',
        '2. Call 1930 National Cyber Helpline to stop illicit transaction settlement.',
        '3. Do NOT provide any follow-up cancellation codes.',
      ],
      timestamp,
    };
  }

  if (lower.includes('police') || lower.includes('cbi') || lower.includes('arrest') || lower.includes('skype')) {
    return {
      reply: 'Potential Digital Arrest scam: Real police or government officials never conduct trials or demand money over video calls.',
      isUrgent: true,
      recommendedHelpline: '1930',
      actionSteps: [
        '1. Disconnect the call immediately.',
        '2. You cannot be arrested virtually over video call.',
        '3. Dial 1930 to report the scammer number.',
      ],
      timestamp,
    };
  }

  return {
    reply: 'Suraksha AI security intelligence has evaluated your query. Stay calm and never send funds under artificial 15-minute deadlines.',
    isUrgent: false,
    recommendedHelpline: null,
    actionSteps: [
      '1. Verify the caller through official bank / government branch contacts.',
      '2. Scan the text or link in Suraksha Scan Center.',
      '3. In doubt, dial 1930 helpline for confirmation.',
    ],
    timestamp,
  };
}
