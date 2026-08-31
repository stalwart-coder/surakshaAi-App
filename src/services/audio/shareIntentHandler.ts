/**
 * Suraksha AI — Share Intent Handler
 * 
 * Handles content shared into Suraksha AI from external apps:
 * - WhatsApp / Telegram text messages → Text Scanner
 * - URLs → Link Inspector
 * - Images / Screenshots → Image Scanner (with OCR)
 * - Audio / voice notes → Audio Scanner
 *
 * Usage:
 *   import { processSharedContent, detectSharedContentType } from './shareIntentHandler';
 *
 * In App.tsx, wire up the Linking listener and call processSharedContent()
 * with the parsed payload. The scan will start automatically without user paste.
 */

import { analyzeWithML } from '../mlNLP';
import { processThreatEvent } from '../alerts/threatAlertManager';
import { AnalysisResult, SecurityAlert } from '../../types/security';

export type SharedContentType = 'text' | 'url' | 'image' | 'audio' | 'unknown';

export interface SharedContentPayload {
  type: SharedContentType;
  /** For text/url: the string value. For image/audio: the file URI. */
  value: string;
  /** Optional: source app name (WhatsApp, Telegram, Files, etc.) */
  sourceApp?: string;
  /** Optional: MIME type for files */
  mimeType?: string;
  /** Optional: filename for files */
  filename?: string;
}

/**
 * Detect the type of shared content from a raw value.
 * Used when the MIME type is not available (e.g. plain text from intent).
 */
export function detectSharedContentType(value: string, mimeType?: string): SharedContentType {
  if (!value) return 'unknown';

  // MIME type takes priority
  if (mimeType) {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('audio/') || mimeType.startsWith('video/')) return 'audio';
    if (mimeType === 'text/plain' || mimeType === 'text/html') {
      // Could still be a URL
      if (/^https?:\/\//i.test(value.trim())) return 'url';
      return 'text';
    }
    if (mimeType === 'text/uri-list' || mimeType === 'application/x-www-form-urlencoded') {
      return 'url';
    }
  }

  // Heuristic: check if value looks like a URL
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed) || /^bit\.ly|^t\.me|^wa\.me|^tinyurl/i.test(trimmed)) {
    return 'url';
  }

  // Check if it looks like a file URI (image or audio)
  if (/\.(jpg|jpeg|png|gif|webp|heic|heif)$/i.test(trimmed)) return 'image';
  if (/\.(mp3|wav|m4a|ogg|aac|flac|opus|3gp|amr)$/i.test(trimmed)) return 'audio';

  return 'text';
}

/**
 * Build a SharedContentPayload from an Android share intent URL.
 * Android passes shared content as custom scheme URLs or through extras.
 * This function parses both formats.
 *
 * Returns null if the URL doesn't contain shareable content.
 */
export function parseShareIntentUrl(url: string): SharedContentPayload | null {
  if (!url) return null;

  try {
    // Handle Expo share intent scheme: suraksha://share?text=...&type=...
    const parsed = new URL(url);
    if (parsed.hostname === 'share' || parsed.pathname.includes('/share')) {
      const text = parsed.searchParams.get('text') || parsed.searchParams.get('message') || '';
      const type = parsed.searchParams.get('type') as SharedContentType | null;
      const mimeType = parsed.searchParams.get('mimeType') || '';
      const sourceApp = parsed.searchParams.get('source') || '';
      const uri = parsed.searchParams.get('uri') || '';

      if (uri) {
        return {
          type: type || detectSharedContentType(uri, mimeType),
          value: uri,
          sourceApp: sourceApp || undefined,
          mimeType: mimeType || undefined,
        };
      }
      if (text) {
        return {
          type: type || detectSharedContentType(text, mimeType),
          value: text,
          sourceApp: sourceApp || undefined,
          mimeType: mimeType || undefined,
        };
      }
    }

    // Handle plain https/http URLs shared into the app
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return {
        type: 'url',
        value: url,
      };
    }
  } catch {
    // Not a valid URL — treat as plain text if non-empty
    if (url.trim()) {
      return {
        type: detectSharedContentType(url),
        value: url,
      };
    }
  }

  return null;
}

/**
 * Processes incoming shared content and routes it to the correct scanner.
 * For text and URLs: calls the ML API and returns the analysis result.
 * For images and audio: returns the URI so the UI can upload to the backend.
 *
 * The caller (App.tsx) should:
 * 1. Call processSharedContent() with the payload
 * 2. Navigate to the appropriate scanner tab with the content pre-loaded
 * 3. Start the scan automatically
 *
 * No manual paste required by the user.
 */
export async function processSharedContent(
  payload: SharedContentPayload,
  onNewAlert?: (alert: SecurityAlert, result: AnalysisResult) => void
): Promise<{
  result: AnalysisResult | null;
  /** Route to navigate to after processing */
  navigateTo: 'TEXT' | 'LINK' | 'SCREENSHOT' | 'CALL_GUARD';
  /** Pre-filled value for the scanner input */
  prefillValue?: string;
}> {
  if (!payload || !payload.value) {
    return { result: null, navigateTo: 'TEXT' };
  }

  const { type, value, sourceApp } = payload;

  // --- Text messages (WhatsApp, Telegram, SMS, email body) ---
  if (type === 'text') {
    let result: AnalysisResult | null = null;
    try {
      const source = (sourceApp as any) || 'WhatsApp';
      const processed = await processThreatEvent(
        { source, text: value, timestamp: Date.now() },
        { alwaysAnalyze: true, scanType: 'TEXT', onNewAlert }
      );
      result = processed?.result || await analyzeWithML(value, 'TEXT');
    } catch {
      // If backend is down, we still pre-fill the scan screen so user can retry
    }
    return { result, navigateTo: 'TEXT', prefillValue: value };
  }

  // --- URLs (links from SMS, WhatsApp, Telegram) ---
  if (type === 'url') {
    let result: AnalysisResult | null = null;
    try {
      const processed = await processThreatEvent(
        { source: 'WhatsApp', text: value, timestamp: Date.now() },
        { alwaysAnalyze: true, scanType: 'LINK', onNewAlert }
      );
      result = processed?.result || await analyzeWithML(value, 'LINK');
    } catch {}
    return { result, navigateTo: 'LINK', prefillValue: value };
  }

  // --- Images / Screenshots: return URI for upload in UI ---
  if (type === 'image') {
    // Image analysis requires upload to backend — prefill the image tab with the URI
    // The ScanScreen will detect the prefill and start the upload/OCR automatically
    return {
      result: null,
      navigateTo: 'SCREENSHOT',
      prefillValue: value, // This is the file URI
    };
  }

  // --- Audio / Voice notes: return URI for upload in UI ---
  if (type === 'audio') {
    return {
      result: null,
      navigateTo: 'CALL_GUARD',
      prefillValue: value, // This is the file URI
    };
  }

  // Fallback: open text scanner with prefill
  return { result: null, navigateTo: 'TEXT', prefillValue: value };
}
