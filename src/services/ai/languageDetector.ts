import { DetectedLanguage } from '../../types/security';

export function detectLanguages(text: string): DetectedLanguage[] {
  const clean = text.trim();
  if (!clean) return [{ name: 'English', code: 'en', percentage: 100, scriptType: 'Latin (Hinglish/Romanized)' }];

  const devanagariMatches = clean.match(/[\u0900-\u0963\u0966-\u097F]/g)?.length || 0;
  const gujaratiMatches = clean.match(/[\u0A80-\u0AFF]/g)?.length || 0;
  const bengaliMatches = clean.match(/[\u0980-\u09FF]/g)?.length || 0;
  const tamilMatches = clean.match(/[\u0B80-\u0BFF]/g)?.length || 0;
  const totalChars = clean.replace(/\s+/g, '').length || 1;

  // Check for Romanized Hindi / Hinglish keywords
  const hinglishKeywords = /\b(aapka|aapke|karo|karein|turant|hai|nahi|hota|karne|hoga|raha|hoon|se|pe|mein|paise|bhejo|bandh|mat|karna|liye|par|aaj)\b/gi;
  const hinglishMatches = clean.match(hinglishKeywords)?.length || 0;

  // Check for Romanized Gujarati / Gujlish keywords
  const gujlishKeywords = /\b(tamaru|tamara|aaje|bandh|thase|karo|maate|tarat|karva|aapo|chhe|athi|nathi|aapela)\b/gi;
  const gujlishMatches = clean.match(gujlishKeywords)?.length || 0;

  // Check for Romanized Tamil / Tanglish keywords
  const tanglishKeywords = /\b(unga|ungada|aagidum|sollunga|panunga|irukku|illa|kudunga|pannu)\b/gi;
  const tanglishMatches = clean.match(tanglishKeywords)?.length || 0;

  const results: DetectedLanguage[] = [];

  if (devanagariMatches > 0) {
    const pct = Math.min(100, Math.round((devanagariMatches / totalChars) * 100));
    results.push({ name: 'Hindi (Devanagari)', code: 'hi', percentage: pct, scriptType: 'Devanagari' });
  }

  if (gujaratiMatches > 0) {
    const pct = Math.min(100, Math.round((gujaratiMatches / totalChars) * 100));
    results.push({ name: 'Gujarati (ગુજરાતી)', code: 'gu', percentage: pct, scriptType: 'Gujarati' });
  }

  if (bengaliMatches > 0) {
    const pct = Math.min(100, Math.round((bengaliMatches / totalChars) * 100));
    results.push({ name: 'Bengali (বাংলা)', code: 'bn', percentage: pct, scriptType: 'Bengali' });
  }

  if (tamilMatches > 0) {
    const pct = Math.min(100, Math.round((tamilMatches / totalChars) * 100));
    results.push({ name: 'Tamil (தமிழ்)', code: 'ta', percentage: pct, scriptType: 'Tamil' });
  }

  if (hinglishMatches > 0) {
    const pct = Math.min(75, 25 + hinglishMatches * 15);
    results.push({ name: 'Hinglish (Hindi in Latin script)', code: 'hi-Latn', percentage: pct, scriptType: 'Latin (Hinglish/Romanized)' });
  }

  if (gujlishMatches > 0) {
    const pct = Math.min(75, 25 + gujlishMatches * 15);
    results.push({ name: 'Gujlish (Gujarati in Latin script)', code: 'gu-Latn', percentage: pct, scriptType: 'Latin (Hinglish/Romanized)' });
  }

  if (tanglishMatches > 0) {
    const pct = Math.min(75, 25 + tanglishMatches * 15);
    results.push({ name: 'Tanglish (Tamil in Latin script)', code: 'ta-Latn', percentage: pct, scriptType: 'Latin (Hinglish/Romanized)' });
  }

  // Always balance with English if latin characters exist
  const latinChars = clean.match(/[a-zA-Z]/g)?.length || 0;
  if (latinChars > 0 && results.length === 0) {
    results.push({ name: 'English', code: 'en', percentage: 100, scriptType: 'Latin (Hinglish/Romanized)' });
  } else if (latinChars > 0) {
    const totalAssigned = results.reduce((acc, l) => acc + l.percentage, 0);
    if (totalAssigned < 100) {
      results.push({ name: 'English', code: 'en', percentage: 100 - totalAssigned, scriptType: 'Latin (Hinglish/Romanized)' });
    }
  }

  return results.length > 0 ? results : [{ name: 'English', code: 'en', percentage: 100, scriptType: 'Latin (Hinglish/Romanized)' }];
}
