/**
 * Suraksha AI — Smart Pre-Filter
 * Lightweight local keyword scanner. Decides if a message is worth sending to the ML API.
 * The filter does NOT make the final scam decision — that is the ML API's job.
 */

// Keywords in English, Hinglish (Romanized Hindi), Hindi (Devanagari), Gujarati
const SCAM_SIGNALS: Array<{ keyword: string; weight: number; language: string }> = [
  // Account / Banking threats
  { keyword: "otp", weight: 10, language: "en" },
  { keyword: "kyc", weight: 10, language: "en" },
  { keyword: "account block", weight: 10, language: "en" },
  { keyword: "account freeze", weight: 10, language: "en" },
  { keyword: "account suspend", weight: 9, language: "en" },
  { keyword: "account closed", weight: 9, language: "en" },
  { keyword: "debit card block", weight: 9, language: "en" },
  { keyword: "credit card block", weight: 9, language: "en" },
  // Hinglish
  { keyword: "account band", weight: 10, language: "hi-Latn" },
  { keyword: "account block ho", weight: 10, language: "hi-Latn" },
  { keyword: "turant", weight: 7, language: "hi-Latn" },
  { keyword: "abhi", weight: 5, language: "hi-Latn" },
  { keyword: "jaldi", weight: 6, language: "hi-Latn" },
  { keyword: "kyc update karo", weight: 10, language: "hi-Latn" },
  { keyword: "paisa bhejo", weight: 10, language: "hi-Latn" },
  { keyword: "verify karo", weight: 7, language: "hi-Latn" },
  { keyword: "link par click karo", weight: 9, language: "hi-Latn" },
  { keyword: "giraftari", weight: 10, language: "hi-Latn" },
  { keyword: "digital arrest", weight: 10, language: "hi-Latn" },
  { keyword: "police action", weight: 9, language: "hi-Latn" },
  // Devanagari Hindi
  { keyword: "खाता बंद", weight: 10, language: "hi" },
  { keyword: "केवाईसी", weight: 10, language: "hi" },
  { keyword: "तुरंत", weight: 7, language: "hi" },
  { keyword: "गिरफ्तारी", weight: 10, language: "hi" },
  { keyword: "पैसे भेजें", weight: 10, language: "hi" },
  { keyword: "लिंक पर क्लिक", weight: 9, language: "hi" },
  // Gujarati
  { keyword: "ખાતું બ્લોક", weight: 10, language: "gu" },
  { keyword: "KYC અપડેટ", weight: 10, language: "gu" },
  { keyword: "તાત્કાલિક", weight: 7, language: "gu" },
  { keyword: "ધરપકડ", weight: 10, language: "gu" },
  // Law enforcement
  { keyword: "police", weight: 8, language: "en" },
  { keyword: "cbi", weight: 9, language: "en" },
  { keyword: "narcotics", weight: 10, language: "en" },
  { keyword: "customs", weight: 8, language: "en" },
  { keyword: "courier", weight: 7, language: "en" },
  { keyword: "parcel", weight: 6, language: "en" },
  { keyword: "warrant", weight: 9, language: "en" },
  { keyword: "arrest", weight: 9, language: "en" },
  { keyword: "fir", weight: 8, language: "en" },
  // Urgency
  { keyword: "urgent", weight: 7, language: "en" },
  { keyword: "immediately", weight: 7, language: "en" },
  { keyword: "right now", weight: 6, language: "en" },
  { keyword: "last chance", weight: 8, language: "en" },
  { keyword: "expire", weight: 6, language: "en" },
  { keyword: "today only", weight: 8, language: "en" },
  // Financial
  { keyword: "upi", weight: 7, language: "en" },
  { keyword: "send money", weight: 9, language: "en" },
  { keyword: "transfer", weight: 5, language: "en" },
  { keyword: "payment", weight: 5, language: "en" },
  { keyword: "bank", weight: 4, language: "en" },
  { keyword: "netbanking", weight: 8, language: "en" },
  { keyword: "sbi", weight: 6, language: "en" },
  { keyword: "hdfc", weight: 6, language: "en" },
  { keyword: "icici", weight: 6, language: "en" },
  // Prizes / Scams
  { keyword: "lottery", weight: 9, language: "en" },
  { keyword: "winner", weight: 8, language: "en" },
  { keyword: "prize", weight: 7, language: "en" },
  { keyword: "reward", weight: 6, language: "en" },
  { keyword: "job offer", weight: 7, language: "en" },
  { keyword: "work from home", weight: 7, language: "en" },
  { keyword: "investment", weight: 6, language: "en" },
  { keyword: "crypto", weight: 7, language: "en" },
  { keyword: "bitcoin", weight: 7, language: "en" },
  // Link / APK
  { keyword: "click here", weight: 8, language: "en" },
  { keyword: "click link", weight: 9, language: "en" },
  { keyword: "verify account", weight: 9, language: "en" },
  { keyword: "download", weight: 5, language: "en" },
  { keyword: "apk", weight: 9, language: "en" },
  { keyword: "bit.ly", weight: 8, language: "en" },
  { keyword: "tinyurl", weight: 8, language: "en" },
  // Fear
  { keyword: "block", weight: 5, language: "en" },
  { keyword: "suspend", weight: 6, language: "en" },
  { keyword: "threat", weight: 8, language: "en" },
  { keyword: "action will be taken", weight: 9, language: "en" },
];

export interface PreFilterResult {
  shouldAnalyze: boolean;
  suspicionScore: number;
  matchedSignals: string[];
  estimatedLanguage: string;
}

const THRESHOLD_FOR_API_CALL = 8; // minimum suspicion score to trigger ML API
const MAX_SCORE = 100;

/**
 * Runs local pre-filter on message text.
 * Returns whether to call ML API and what signals matched.
 */
export function preFilterMessage(text: string, alwaysAnalyze = false): PreFilterResult {
  if (!text || text.trim().length < 4) {
    return { shouldAnalyze: false, suspicionScore: 0, matchedSignals: [], estimatedLanguage: "en" };
  }

  const lower = text.toLowerCase().trim();
  let totalScore = 0;
  const matched: string[] = [];
  const langCounts: Record<string, number> = {};

  for (const signal of SCAM_SIGNALS) {
    if (lower.includes(signal.keyword.toLowerCase())) {
      totalScore += signal.weight;
      matched.push(signal.keyword);
      langCounts[signal.language] = (langCounts[signal.language] || 0) + 1;
    }
  }

  // Cap score
  const normalizedScore = Math.min(Math.round((totalScore / 60) * 100), MAX_SCORE);

  // Detect dominant language
  const estimatedLanguage =
    Object.entries(langCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "en";

  const shouldAnalyze = alwaysAnalyze || normalizedScore >= THRESHOLD_FOR_API_CALL;

  return {
    shouldAnalyze,
    suspicionScore: normalizedScore,
    matchedSignals: matched,
    estimatedLanguage,
  };
}

/**
 * Simple deduplication hash for message content.
 * Strips whitespace variations so identical messages have same hash.
 */
export function hashMessage(text: string): string {
  const cleaned = text.toLowerCase().replace(/\s+/g, " ").trim();
  let hash = 0;
  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(36);
}
