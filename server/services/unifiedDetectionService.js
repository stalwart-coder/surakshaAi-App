/**
 * Suraksha AI — Unified Backend Fraud Detection Pipeline
 *
 * Common pipeline:
 *   Input → Validation → Extraction → Detection → Risk Assessment → Structured Result
 *
 * Guarantees:
 * - Risk levels: SAFE | LOW | MEDIUM | HIGH | CRITICAL
 * - `riskScore` (0–100) and `confidence` (0–100) are strictly separate fields.
 * - Never fabricates results or labels unverified inputs SAFE blindly.
 * - Preserves existing MuRIL hook, SurakshaNLP heuristics, Tesseract.js, AssemblyAI, and Gemini.
 */

const { analyzeTextMessage } = require('./messageAnalysisService');
const { analyzeUrlAsync } = require('./linkAnalysisService');
const { analyzeScreenshotImage } = require('./imageAnalysisService');
const { analyzeAudioRecording } = require('./audioAnalysisService');

const PAYMENT_INSTRUCTION_REGEX =
  /\b(transfer\s+(?:rs\.?|inr|₹)?\s*\d+|send\s+(?:rs\.?|inr|₹)?\s*\d+|pay\s+(?:now|immediately|rs\.?|inr|₹)|upi\s*pin|enter\s*pin|scan\s*(?:this\s*)?qr|security\s*deposit|processing\s*fee|registration\s*fee|clearance\s*fee|bail\s*money|refund\s*link|collect\s*request)\b/gi;

function extractEntities(text) {
  const safeText = String(text || '');
  const urls = safeText.match(/https?:\/\/[^\s"'<>]+|www\.[^\s"'<>]+|bit\.ly\/[^\s"'<>]+|tinyurl\.com\/[^\s"'<>]+/gi) || [];
  const phoneNumbers = safeText.match(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g) || [];
  const upiIds = safeText.match(/[a-zA-Z0-9._-]+@[a-zA-Z0-9]+/g) || [];
  const paymentInstructions = safeText.match(PAYMENT_INSTRUCTION_REGEX) || [];

  return {
    urls: Array.from(new Set(urls)),
    phoneNumbers: Array.from(new Set(phoneNumbers)),
    upiIds: Array.from(new Set(upiIds)),
    paymentInstructions: Array.from(new Set(paymentInstructions.map((m) => m.trim()))),
  };
}

function normalizeRiskLevel(level, score) {
  const upper = String(level || '').toUpperCase();
  if (upper === 'CRITICAL' || upper === 'HIGH' || upper === 'MEDIUM' || upper === 'LOW' || upper === 'SAFE') {
    return upper;
  }
  if (upper === 'SUSPICIOUS') return 'MEDIUM';
  if (score >= 85) return 'CRITICAL';
  if (score >= 65) return 'HIGH';
  if (score >= 38) return 'MEDIUM';
  if (score >= 20) return 'LOW';
  return 'SAFE';
}

function deriveConfidence(rawResult, scanType) {
  if (typeof rawResult.confidence === 'number' && rawResult.confidence >= 0 && rawResult.confidence <= 100) {
    return Math.round(rawResult.confidence);
  }
  if (scanType === 'SCREENSHOT' && typeof rawResult.ocrConfidence === 'number') {
    return Math.max(15, Math.min(98, Math.round(rawResult.ocrConfidence)));
  }
  if (scanType === 'AUDIO' && rawResult.transcript && typeof rawResult.transcript.confidence === 'number') {
    return Math.max(15, Math.min(98, Math.round(rawResult.transcript.confidence * 100)));
  }
  if (rawResult.source === 'ml_model') return 88;
  if (rawResult.urlAnalysis?.threatIntel?.checked) return 90;
  if (scanType === 'LINK') return 68; // Heuristic-only URL check
  return 72; // Deterministic heuristic NLP baseline
}

function buildStructuredResult(scanType, inputContent, rawResult, extra = {}) {
  const riskScore = Math.max(0, Math.min(100, Math.round(Number(rawResult.riskScore) || 0)));
  const riskLevel = normalizeRiskLevel(rawResult.riskLevel, riskScore);
  const confidence = deriveConfidence(rawResult, scanType);
  const extractedEntities = rawResult.detectedEntities
    ? {
        ...extractEntities(inputContent),
        urls: Array.from(new Set([...(rawResult.detectedEntities.urls || []), ...extractEntities(inputContent).urls])),
        phoneNumbers: Array.from(
          new Set([...(rawResult.detectedEntities.phoneNumbers || []), ...extractEntities(inputContent).phoneNumbers])
        ),
        upiIds: Array.from(new Set([...(rawResult.detectedEntities.upiIds || []), ...extractEntities(inputContent).upiIds])),
      }
    : extractEntities(inputContent);

  const limitations = Array.isArray(extra.limitations) ? [...extra.limitations] : [];
  if (rawResult.source === 'offline_heuristic' && scanType === 'TEXT') {
    limitations.push('Evaluated using SurakshaNLP heuristic engine (remote MuRIL endpoint not enabled).');
  }
  if (scanType === 'LINK' && !rawResult.urlAnalysis?.threatIntel?.checked) {
    limitations.push('External threat-intelligence API is not configured; verdict is based on structural URL & redirect checks.');
  }
  if (scanType === 'SCREENSHOT' && typeof rawResult.ocrConfidence === 'number' && rawResult.ocrConfidence < 75) {
    limitations.push(`OCR confidence was moderate (${rawResult.ocrConfidence}%). Verify extracted text if image was blurry.`);
  }

  const indicators = Array.isArray(rawResult.indicators) ? rawResult.indicators : [];
  const recommendedActions = Array.isArray(rawResult.stepByStepPlaybook)
    ? rawResult.stepByStepPlaybook
    : rawResult.immediateAction
      ? [rawResult.immediateAction]
      : ['Verify sender identity through official channels before taking action.'];

  return {
    ...rawResult,
    scanType,
    type: scanType,
    riskLevel,
    riskScore,
    confidence,
    summary: rawResult.explanation || rawResult.scamCategory || 'Analysis complete.',
    fraudIndicators: indicators,
    extractedEntities,
    detectedEntities: extractedEntities,
    recommendedActions,
    limitations,
    isScam: riskLevel === 'CRITICAL' || riskLevel === 'HIGH' || riskLevel === 'MEDIUM',
    ...extra,
  };
}

/**
 * Parse a QR payload into URL | UPI | PHONE | TEXT
 */
function parseQrPayload(rawData) {
  const clean = String(rawData || '').trim();
  const lower = clean.toLowerCase();

  if (lower.startsWith('upi://pay')) {
    try {
      const parsed = new URL(clean);
      const pa = parsed.searchParams.get('pa') || undefined;
      const pn = parsed.searchParams.get('pn') || undefined;
      const am = parsed.searchParams.get('am') || undefined;
      const cu = parsed.searchParams.get('cu') || undefined;
      const tn = parsed.searchParams.get('tn') || undefined;
      return { rawData: clean, payloadType: 'UPI', upiDetails: { pa, pn, am, cu, tn } };
    } catch {
      return { rawData: clean, payloadType: 'UPI', upiDetails: {} };
    }
  }

  if (/^https?:\/\//i.test(clean) || /^www\./i.test(clean) || /^[a-z0-9-]+\.[a-z]{2,}(\/|$)/i.test(clean)) {
    return { rawData: clean, payloadType: 'URL' };
  }

  if (/^tel:/i.test(clean) || /^\+?[0-9\s-]{8,15}$/.test(clean)) {
    return { rawData: clean, payloadType: 'PHONE' };
  }

  return { rawData: clean, payloadType: 'TEXT' };
}

async function runUnifiedScan({ type, payload, db }) {
  const scanType = String(type || 'TEXT').toUpperCase();

  if (scanType === 'TEXT') {
    const text = String(payload?.text || '').trim();
    if (!text) throw Object.assign(new Error('Message text is required.'), { statusCode: 400 });
    const raw = await analyzeTextMessage(text);
    const entities = extractEntities(text);

    // Enrich with embedded URL analysis (max 2 URLs, no redirect abuse)
    if (entities.urls.length > 0) {
      const urlCheck = await analyzeUrlAsync(entities.urls[0], { followRedirects: false });
      if (urlCheck.riskScore > raw.riskScore) {
        raw.riskScore = urlCheck.riskScore;
        raw.riskLevel = normalizeRiskLevel(urlCheck.riskLevel, urlCheck.riskScore);
        raw.indicators = Array.from(new Set([...(raw.indicators || []), ...(urlCheck.indicators || [])]));
      }
    }

    return buildStructuredResult('TEXT', text, raw);
  }

  if (scanType === 'LINK') {
    const inputUrl = String(payload?.url || '').trim();
    if (!inputUrl) throw Object.assign(new Error('Website URL is required.'), { statusCode: 400 });
    const raw = await analyzeUrlAsync(inputUrl, { followRedirects: true });
    return buildStructuredResult('LINK', inputUrl, raw);
  }

  if (scanType === 'SCREENSHOT') {
    const { buffer, originalname, mimetype, userEditedText } = payload || {};
    const raw = await analyzeScreenshotImage(buffer, originalname, mimetype, userEditedText);
    const entities = extractEntities(raw.extractedText || '');

    // If screenshot contains URLs, check the first URL structurally
    if (entities.urls.length > 0) {
      const urlCheck = await analyzeUrlAsync(entities.urls[0], { followRedirects: false });
      if (urlCheck.riskScore > raw.riskScore) {
        raw.riskScore = Math.max(raw.riskScore, urlCheck.riskScore);
        raw.riskLevel = normalizeRiskLevel(urlCheck.riskLevel, raw.riskScore);
        raw.indicators = Array.from(new Set([...(raw.indicators || []), ...(urlCheck.indicators || [])]));
      }
    }

    if (entities.paymentInstructions.length > 0) {
      raw.indicators = Array.from(
        new Set([...(raw.indicators || []), `Payment instruction detected: ${entities.paymentInstructions[0]}`])
      );
      raw.riskScore = Math.max(raw.riskScore || 0, 55);
      raw.riskLevel = normalizeRiskLevel(raw.riskLevel, raw.riskScore);
    }

    return buildStructuredResult('SCREENSHOT', raw.extractedText || '', raw, {
      detectedEntities: entities,
      ocrConfidence: raw.ocrConfidence,
    });
  }

  if (scanType === 'AUDIO') {
    const { buffer, originalname, mimetype, userEditedTranscript } = payload || {};
    const raw = await analyzeAudioRecording(buffer, originalname, mimetype, userEditedTranscript);
    return buildStructuredResult('AUDIO', raw.transcript?.text || '', raw);
  }

  if (scanType === 'QR') {
    const rawData = String(payload?.rawData || '').trim();
    if (!rawData) throw Object.assign(new Error('QR code content is required.'), { statusCode: 400 });
    const qrDecoded = parseQrPayload(rawData);

    if (qrDecoded.payloadType === 'URL') {
      const raw = await analyzeUrlAsync(qrDecoded.rawData, { followRedirects: true });
      return buildStructuredResult('QR', rawData, raw, { qrDecoded });
    }

    if (qrDecoded.payloadType === 'UPI') {
      const pa = (qrDecoded.upiDetails?.pa || '').trim().toLowerCase();
      const tn = qrDecoded.upiDetails?.tn || '';
      const am = qrDecoded.upiDetails?.am || '';
      const reports = pa && db ? db.getUpiReports(pa) : [];
      const indicators = [];
      let riskScore = 25; // Never blindly mark unknown QR payment as SAFE
      let riskLevel = 'LOW';

      indicators.push(`UPI Payment QR detected — Payee: ${pa || 'Unknown'}`);
      if (am) {
        indicators.push(`Pre-filled amount: ₹${am}. Remember: scanning a QR ALWAYS sends money, never receives it.`);
        riskScore += 15;
      }
      if (tn) {
        const noteCheck = await analyzeTextMessage(tn);
        if (noteCheck.isScam) {
          indicators.push(...(noteCheck.indicators || []));
          riskScore = Math.max(riskScore, noteCheck.riskScore);
        }
      }
      if (reports.length > 0) {
        riskScore = Math.min(95, Math.max(riskScore, 45 + reports.length * 10));
        indicators.push(`${reports.length} community scam report(s) found for UPI ID "${pa}".`);
      }

      riskLevel = normalizeRiskLevel(null, riskScore);
      const raw = {
        riskScore,
        riskLevel,
        isScam: riskScore >= 38,
        scamCategory: reports.length > 0 ? 'REPORTED_FRAUD_UPI_QR' : 'UPI_PAYMENT_QR',
        indicators,
        explanation:
          reports.length > 0
            ? `Caution: UPI ID "${pa}" has ${reports.length} community report(s). Do NOT send money.`
            : `This QR initiates a UPI payment to "${pa || 'unknown payee'}"${am ? ` for ₹${am}` : ''}. Verify the recipient name before paying. Never scan a QR to receive a refund.`,
        immediateAction:
          reports.length > 0
            ? 'Do NOT proceed with this payment. Block the sender and report to 1930 if money was lost.'
            : 'Verify the payee name carefully. Do NOT enter your UPI PIN unless you intend to SEND money.',
        stepByStepPlaybook: [
          'Do NOT enter your UPI PIN to "receive" money or refunds.',
          'Confirm the recipient business/person name independently.',
          'Report fraudulent QR codes to 1930 or cybercrime.gov.in.',
        ],
        source: reports.length > 0 ? 'community_reports' : 'offline_heuristic',
        confidence: reports.length > 0 ? 85 : 65,
      };
      return buildStructuredResult('QR', rawData, raw, {
        qrDecoded,
        communityReportCount: reports.length,
        limitations: ['Only community-reported UPI IDs are flagged; unknown UPI IDs require manual payee verification.'],
      });
    }

    // TEXT or PHONE QR payload
    const raw = await analyzeTextMessage(qrDecoded.rawData);
    return buildStructuredResult('QR', rawData, raw, { qrDecoded });
  }

  throw Object.assign(new Error(`Unsupported scan type: ${scanType}`), { statusCode: 400 });
}

module.exports = {
  runUnifiedScan,
  extractEntities,
  parseQrPayload,
  normalizeRiskLevel,
  buildStructuredResult,
};
