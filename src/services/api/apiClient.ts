// Suraksha AI — API Client
// Communicates with the Suraksha AI backend when reachable.
// Falls back to on-device heuristic ML for text analysis.
// Always surfaces honest errors — never returns SAFE on failure.
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import { AnalysisResult, EvidenceItem } from '../../types/security';
import { analyzeWithML } from '../mlNLP';
import { analyzeSuspiciousLink } from '../scanner/linkAnalyzer';
import { surakshaStorage, STORAGE_KEYS } from '../storage/asyncStorage';

// ==========================================
// BACKEND URL CONFIGURATION
// Direct MemberExpression `process.env.EXPO_PUBLIC_API_URL` is required so
// babel-preset-expo statically inlines it into the Hermes release bundle.
// Falls back to public `expo.extra.apiUrl` from app.json in release builds.
// Localhost / 10.0.2.2 fallbacks are restricted strictly to __DEV__ builds.
// ==========================================
const INLINE_EXPO_API_URL = process.env.EXPO_PUBLIC_API_URL || '';
const APP_CONFIG_API_URL: string =
  (() => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      return require('../../../app.json')?.expo?.extra?.apiUrl || '';
    } catch {
      return '';
    }
  })();

const IS_DEV_BUILD = typeof __DEV__ !== 'undefined' ? __DEV__ : true;
const CLEAN_ENV_URL = (INLINE_EXPO_API_URL || (!IS_DEV_BUILD ? APP_CONFIG_API_URL : ''))
  .trim()
  .replace(/\/+$/, '');

const BACKEND_CANDIDATES: string[] = Array.from(
  new Set(
    [
      CLEAN_ENV_URL,
      ...(IS_DEV_BUILD
        ? Platform.OS === 'web'
          ? ['http://localhost:4000/api']
          : ['http://10.0.2.2:4000/api', 'http://localhost:4000/api']
        : []),
    ].filter(Boolean)
  )
);

export function isBackendConfigured(): boolean {
  return BACKEND_CANDIDATES.length > 0;
}

export const API_VERSION = 'v2';

export async function fetchApiMeta() {
  return await request('/v2/meta', {}, 8000);
}

export async function checkBackendHealth(): Promise<boolean> {
  if (BACKEND_CANDIDATES.length === 0) return false;
  try {
    const data = await request('/health', {}, 6000);
    return data?.status === 'ok';
  } catch {
    return false;
  }
}

export async function fetchRemoteConfig() {
  return await request('/config/remote', {}, 8000);
}

export async function fetchScamIntelligence() {
  return await request('/intelligence', {}, 10000);
}

export async function refreshScamIntelligence() {
  return await request('/intelligence/refresh', { method: 'POST' }, 15000);
}

export function getBackendBaseUrl(): string {
  return BACKEND_CANDIDATES[0] || '';
}

let activeAuthToken: string | null = null;
let currentUserId: string = 'guest_user';

// ==========================================
// ANDROID URI RESOLVER
// content:// URIs cannot be read by fetch() on Android.
// We copy them to a local file:// path first via expo-file-system.
// ==========================================
async function resolveAndroidUri(uri: string, extension: string = '.tmp'): Promise<string> {
  if (Platform.OS !== 'android' || !uri.startsWith('content://')) {
    return uri; // Already a file:// or http:// — return as-is
  }
  try {
    const destPath = `${FileSystem.cacheDirectory}suraksha_upload_${Date.now()}${extension}`;
    await FileSystem.copyAsync({ from: uri, to: destPath });
    const info = await FileSystem.getInfoAsync(destPath);
    if (!info.exists || (info as any).size === 0) {
      throw new Error('Copied file is empty or does not exist');
    }
    return destPath;
  } catch (e: any) {
    throw new Error(`Unable to read file: ${e?.message || 'File access denied'}`);
  }
}

export function setAuthToken(token: string | null, userId: string = 'guest_user') {
  activeAuthToken = token;
  currentUserId = userId;
}

async function request(endpoint: string, options: RequestInit = {}, timeoutMs = 12000): Promise<any> {
  if (BACKEND_CANDIDATES.length === 0) {
    throw new Error('BACKEND_NOT_CONFIGURED');
  }

  const headers: Record<string, string> = {
    'x-user-id': currentUserId,
    ...(options.headers as Record<string, string>),
  };

  if (activeAuthToken) {
    headers['Authorization'] = `Bearer ${activeAuthToken}`;
  }

  for (const base of BACKEND_CANDIDATES) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${base}${endpoint}`, {
        ...options,
        headers,
        signal: controller.signal,
      });

      if (res.ok) {
        return await res.json();
      }

      // Server returned an error response — surface it immediately (do NOT mask as unreachable)
      let errBody: any = {};
      try { errBody = await res.json(); } catch {}
      const serverErr: any = new Error(errBody.error || `Server error (${res.status})`);
      serverErr.isHttpError = true;
      serverErr.status = res.status;
      throw serverErr;
    } catch (e: any) {
      if (e?.isHttpError) {
        throw e;
      }
      if (e?.name === 'AbortError') continue; // Timed out — try next
      // Network error — try next candidate
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw new Error('BACKEND_UNREACHABLE');
}

async function saveLocalScanHistory(result: AnalysisResult) {
  try {
    const existing = (await surakshaStorage.getItem<any[]>(STORAGE_KEYS.SCAN_HISTORY)) || [];
    const entry = {
      id: result.id,
      type: result.type,
      inputContent: result.inputContent,
      createdAt: new Date().toISOString(),
      analysis: result,
    };
    const next = [entry, ...existing.filter((s) => s.id !== result.id)].slice(0, 100);
    await surakshaStorage.setItem(STORAGE_KEYS.SCAN_HISTORY, next);
  } catch {}
}

// ==========================================
// TEXT SCAN — Offline-First On-Device AI (Layer A + B + C)
// Runs completely without internet or external servers.
// ==========================================
export async function submitTextScan(text: string, privacyPreference = 'SAVE_HISTORY'): Promise<AnalysisResult> {
  const result = await analyzeWithML(text, 'TEXT');
  if (privacyPreference === 'SAVE_HISTORY') {
    await saveLocalScanHistory(result);
  }
  return result;
}

// ==========================================
// LINK SCAN — backend + offline linkAnalyzer fallback
// ==========================================
export async function submitLinkScan(url: string, privacyPreference = 'SAVE_HISTORY'): Promise<AnalysisResult> {
  try {
    const data = await request('/scan/link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, privacyPreference }),
    });

    const localResult: AnalysisResult = {
      ...data.result,
      id: data.scanId || `scan_${Date.now()}`,
      type: 'LINK',
      inputContent: url,
      source: data.result?.source || 'offline_heuristic',
    };
    if (privacyPreference === 'SAVE_HISTORY') {
      await saveLocalScanHistory(localResult);
    }
    return localResult;
  } catch (e: any) {
    if (e.message === 'BACKEND_UNREACHABLE' || e.message === 'BACKEND_NOT_CONFIGURED') {
      const localLink = analyzeSuspiciousLink(url);
      const isScam = localLink.riskLevel !== 'SAFE' && localLink.riskLevel !== 'LOW';
      const normalizedRisk =
        localLink.riskLevel === 'SAFE' ? 'LOW' : localLink.riskLevel === 'SUSPICIOUS' ? 'MEDIUM' : localLink.riskLevel;
      const localResult: AnalysisResult = {
        id: `scan-link-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: 'LINK',
        inputContent: url,
        riskScore: localLink.riskScore,
        riskLevel: normalizedRisk,
        confidence: 62,
        scamCategory: localLink.isBrandMismatch
          ? 'Brand Impersonation Phishing'
          : localLink.hasPunycode
          ? 'Homograph Punycode Trap'
          : localLink.isShortened
          ? 'Shortened Obfuscated Link'
          : isScam
          ? 'Suspicious Phishing URL'
          : 'Unverified Domain',
        categoryDescription: localLink.reasons.map((r) => r.description).join(' '),
        isScam,
        detectedLanguages: [{ name: 'English', code: 'en', percentage: 100, scriptType: 'Latin (Hinglish/Romanized)' }],
        manipulationTactics: [],
        reasons: localLink.reasons.map((r, i) => ({
          id: `link-r-${i}`,
          title: r.title,
          description: r.description,
          severity: r.severity,
          indicatorType: 'SUSPICIOUS_LINK',
        })),
        immediateAction: isScam
          ? 'Do NOT open this link or enter banking/personal credentials.'
          : 'Offline structural check found no high-risk markers, but external threat intelligence was unavailable. Proceed with caution.',
        stepByStepPlaybook: isScam
          ? ['Do not click the URL.', 'Never install APK downloads from links.', 'Use official apps directly.']
          : ['Confirm domain spelling and HTTPS certificate lock before entering credentials.'],
        safeToRespond: !isScam,
        source: 'offline_heuristic',
        modelVersion: 'SurakshaLink-Offline-v2.1',
        explanation:
          localLink.reasons[0]?.description ||
          'Link evaluated offline. External threat intelligence was unavailable so this URL is NOT guaranteed safe.',
        limitations: ['Backend unreachable: redirect analysis and external threat-intelligence checks were skipped.'],
        urlAnalysis: {
          domain: localLink.domain,
          isBrandMismatch: localLink.isBrandMismatch,
          isShortened: localLink.isShortened,
          hasPunycode: localLink.hasPunycode,
          suspiciousSubdomains: localLink.suspiciousSubdomains,
          safePreviewUrl: localLink.safePreviewUrl,
          threatIntel: { checked: false, verdict: 'OFFLINE' },
        },
      };
      if (privacyPreference === 'SAVE_HISTORY') {
        await saveLocalScanHistory(localResult);
      }
      return localResult;
    }
    throw e;
  }
}

// ==========================================
// IMAGE SCAN — honest failure when backend down
// ==========================================
export async function submitImageScan(
  imageBlobOrBase64: { uri: string; name: string; type: string } | Blob,
  privacyPreference = 'SAVE_HISTORY',
  userEditedText?: string
): Promise<AnalysisResult> {
  try {
    const formData = new FormData();
    if ('uri' in imageBlobOrBase64) {
      if (Platform.OS === 'web') {
        const resp = await fetch(imageBlobOrBase64.uri);
        const blob = await resp.blob();
        formData.append('image', blob, imageBlobOrBase64.name || 'screenshot.jpg');
      } else {
        const ext = imageBlobOrBase64.name?.includes('.') ? '.' + imageBlobOrBase64.name.split('.').pop() : '.jpg';
        const resolvedUri = await resolveAndroidUri(imageBlobOrBase64.uri, ext);
        formData.append('image', {
          uri: resolvedUri,
          name: imageBlobOrBase64.name || 'screenshot.jpg',
          type: imageBlobOrBase64.type || 'image/jpeg',
        } as any);
      }
    } else {
      formData.append('image', imageBlobOrBase64, 'screenshot.png');
    }

    formData.append('privacyPreference', privacyPreference);
    if (userEditedText) {
      formData.append('userEditedText', userEditedText);
    }

    let data: any = null;

    for (const base of BACKEND_CANDIDATES) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s for OCR
        const reqHeaders: Record<string, string> = { 'x-user-id': currentUserId };
        if (activeAuthToken) reqHeaders['Authorization'] = `Bearer ${activeAuthToken}`;

        const res = await fetch(`${base}/scan/image`, {
          method: 'POST',
          headers: reqHeaders,
          body: formData,
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        const body = await res.json();
        if (!res.ok) {
          throw new Error(body.error || `Image scan failed (${res.status})`);
        }
        data = body;
        break;
      } catch (innerErr: any) {
        // Only retry network errors, not backend errors
        if (innerErr.message &&
            !innerErr.message.includes('Failed to fetch') &&
            !innerErr.message.includes('Network request failed') &&
            !innerErr.message.includes('abort')) {
          throw innerErr; // Backend returned a real error — surface it
        }
      }
    }

    if (!data) {
      if (userEditedText?.trim()) {
        return await analyzeWithML(userEditedText, 'SCREENSHOT');
      }
      throw new Error('Image analysis is currently unavailable. Please check your internet connection.');
    }

    const imageResult: AnalysisResult = {
      ...data.result,
      id: data.scanId || `scan_${Date.now()}`,
      type: 'SCREENSHOT',
      inputContent: data.result.extractedText || userEditedText || '',
      source: data.result?.source || 'offline_heuristic',
      ocrConfidence: data.result?.ocrConfidence,
      confidence: data.result?.confidence ?? data.result?.ocrConfidence,
    };
    if (privacyPreference === 'SAVE_HISTORY') {
      await saveLocalScanHistory(imageResult);
    }
    return imageResult;
  } catch (e: any) {
    const msg = (e?.message || '').toLowerCase();
    if (msg.includes('text') || msg.includes('ocr') || msg.includes('format') ||
        msg.includes('large') || msg.includes('empty') || msg.includes('readable')) {
      throw e; // Surface backend OCR-specific errors
    }
    if (userEditedText?.trim()) {
      return await analyzeWithML(userEditedText, 'SCREENSHOT');
    }
    throw new Error('Image analysis is currently unavailable. Please check your internet connection.');
  }
}

// ==========================================
// AUDIO SCAN — honest failure when backend down
// ==========================================
export async function submitAudioScan(
  audioBlobOrFile: { uri: string; name: string; type: string } | Blob,
  privacyPreference = 'SAVE_HISTORY',
  onProgress?: (step: string, progress: number) => void
): Promise<AnalysisResult> {
  try {
    const formData = new FormData();
    onProgress?.('Preparing audio file...', 5);
    if ('uri' in audioBlobOrFile) {
      if (Platform.OS === 'web') {
        const resp = await fetch(audioBlobOrFile.uri);
        const blob = await resp.blob();
        formData.append('audio', blob, audioBlobOrFile.name || 'recording.m4a');
      } else {
        const ext = audioBlobOrFile.name?.includes('.') ? '.' + audioBlobOrFile.name.split('.').pop() : '.m4a';
        const resolvedUri = await resolveAndroidUri(audioBlobOrFile.uri, ext);
        formData.append('audio', {
          uri: resolvedUri,
          name: audioBlobOrFile.name || 'recording.m4a',
          type: audioBlobOrFile.type || 'audio/m4a',
        } as any);
      }
    } else {
      formData.append('audio', audioBlobOrFile, 'recording.m4a');
    }

    formData.append('privacyPreference', privacyPreference);
    onProgress?.('Uploading audio for transcription...', 15);

    const initial = await request('/scan/audio', {
      method: 'POST',
      body: formData,
    }, 30000);

    const scanId = initial.scanId;
    let completedResult = null;
    let failedError: string | null = null;
    let attempts = 0;

    while (!completedResult && !failedError && attempts < 40) {
      await new Promise((r) => setTimeout(r, 3000));
      attempts++;

      try {
        const statusData = await request(`/scan/${scanId}/status`);
        if (statusData.progress) {
          onProgress?.(statusData.currentStep || 'Transcribing audio...', statusData.progress);
        }

        if (statusData.status === 'COMPLETE' && statusData.result) {
          completedResult = statusData.result;
          break;
        }

        if (statusData.status === 'FAILED') {
          failedError = statusData.error || 'Audio processing failed.';
          break;
        }
      } catch {}
    }

    if (failedError) {
      throw new Error(failedError);
    }

    if (!completedResult) {
      throw new Error('Audio transcription timed out. Please try a shorter clip.');
    }

    const audioResult: AnalysisResult = {
      ...completedResult,
      id: scanId,
      type: 'CALL_GUARD',
      inputContent: completedResult.transcript?.text || '',
    };
    if (privacyPreference === 'SAVE_HISTORY') {
      await saveLocalScanHistory(audioResult);
    }
    return audioResult;
  } catch (e: any) {
    if (e.message === 'BACKEND_NOT_CONFIGURED') {
      throw new Error('Audio analysis backend is not configured in this build. Set EXPO_PUBLIC_API_URL to your deployed HTTPS server.');
    }
    if (e.message === 'BACKEND_UNREACHABLE') {
      throw new Error('Audio analysis requires an internet connection to the Suraksha AI server. Please check your connection and try again.');
    }
    throw e;
  }
}

// ==========================================
// QR CODE SCAN — backend + offline URL/UPI/text fallback
// Never automatically opens decoded URLs or initiates payments.
// ==========================================
export async function submitQrScan(rawData: string, privacyPreference = 'SAVE_HISTORY'): Promise<AnalysisResult> {
  const clean = (rawData || '').trim();
  if (!clean) {
    throw new Error('Please provide decoded QR content to analyze.');
  }

  try {
    const data = await request('/scan/qr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawData: clean, privacyPreference }),
    });

    const qrResult: AnalysisResult = {
      ...data.result,
      id: data.scanId || `scan_qr_${Date.now()}`,
      type: 'QR',
      inputContent: clean,
      source: data.result?.source || 'offline_heuristic',
    };
    if (privacyPreference === 'SAVE_HISTORY') {
      await saveLocalScanHistory(qrResult);
    }
    return qrResult;
  } catch (e: any) {
    if (e.message !== 'BACKEND_UNREACHABLE' && e.message !== 'BACKEND_NOT_CONFIGURED') {
      throw e;
    }

    // Honest offline fallback
    const lower = clean.toLowerCase();
    if (lower.startsWith('upi://pay')) {
      let pa: string | undefined;
      let pn: string | undefined;
      let am: string | undefined;
      try {
        const u = new URL(clean);
        pa = u.searchParams.get('pa') || undefined;
        pn = u.searchParams.get('pn') || undefined;
        am = u.searchParams.get('am') || undefined;
      } catch {}

      const result: AnalysisResult = {
        id: `scan-qr-upi-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: 'QR',
        inputContent: clean,
        riskScore: am ? 40 : 25,
        riskLevel: am ? 'MEDIUM' : 'LOW',
        confidence: 60,
        scamCategory: 'UPI Payment QR (Offline Check)',
        categoryDescription: `Initiates a UPI payment to ${pa || 'unknown payee'}${am ? ` for ₹${am}` : ''}.`,
        isScam: false,
        detectedLanguages: [{ name: 'English', code: 'en', percentage: 100, scriptType: 'Latin (Hinglish/Romanized)' }],
        manipulationTactics: [],
        reasons: [
          {
            id: 'qr-upi-warn',
            title: 'Payment QR Detected',
            description: 'Scanning a QR ALWAYS sends money — never scan a QR to receive money or refunds.',
            severity: 'WARNING',
            indicatorType: 'FINANCIAL',
          },
        ],
        immediateAction: 'Verify the recipient name before entering your UPI PIN. Do NOT pay unless intended.',
        stepByStepPlaybook: [
          'Confirm payee UPI ID independently.',
          'Never enter UPI PIN to receive refunds.',
        ],
        safeToRespond: false,
        source: 'offline_heuristic',
        explanation: `Decoded UPI payment QR for "${pa || 'unknown'}"${pn ? ` (${pn})` : ''}${am ? `, amount ₹${am}` : ''}. Community report check skipped (offline).`,
        limitations: ['Backend unreachable: community scam reports for this UPI ID could not be checked.'],
        qrDecoded: { rawData: clean, payloadType: 'UPI', upiDetails: { pa, pn, am } },
      };
      if (privacyPreference === 'SAVE_HISTORY') {
        await saveLocalScanHistory(result);
      }
      return result;
    }

    if (/^https?:\/\//i.test(clean) || /^www\./i.test(clean)) {
      const linkRes = await submitLinkScan(clean, 'NO_HISTORY');
      const result: AnalysisResult = {
        ...linkRes,
        id: `scan-qr-url-${Date.now()}`,
        type: 'QR',
        qrDecoded: { rawData: clean, payloadType: 'URL' },
      };
      if (privacyPreference === 'SAVE_HISTORY') {
        await saveLocalScanHistory(result);
      }
      return result;
    }

    const textRes = await analyzeWithML(clean, 'QR');
    const result: AnalysisResult = {
      ...textRes,
      type: 'QR',
      qrDecoded: { rawData: clean, payloadType: 'TEXT' },
    };
    if (privacyPreference === 'SAVE_HISTORY') {
      await saveLocalScanHistory(result);
    }
    return result;
  }
}

// ==========================================
// SCAN HISTORY — Offline-First AsyncStorage + Optional Server Sync
// ==========================================
export async function fetchScanHistory(type?: string, search?: string, riskLevel?: string) {
  const localRecords = (await surakshaStorage.getItem<any[]>(STORAGE_KEYS.SCAN_HISTORY)) || [];
  let remoteRecords: any[] = [];
  if (activeAuthToken) {
    try {
      let endpoint = '/scans?';
      if (type) endpoint += `type=${type}&`;
      if (search) endpoint += `search=${encodeURIComponent(search)}&`;
      if (riskLevel) endpoint += `riskLevel=${riskLevel}&`;
      const data = await request(endpoint, {}, 4000);
      remoteRecords = data.scans || [];
    } catch {
      remoteRecords = [];
    }
  }

  const byId = new Map<string, any>();
  for (const r of [...localRecords, ...remoteRecords]) {
    if (r?.id && !byId.has(r.id)) byId.set(r.id, r);
  }
  let merged = Array.from(byId.values());
  if (type) merged = merged.filter((s) => s.type === type);
  if (riskLevel) merged = merged.filter((s) => s.analysis?.riskLevel === riskLevel);
  if (search) {
    const q = search.toLowerCase();
    merged = merged.filter(
      (s) =>
        (s.inputContent || '').toLowerCase().includes(q) ||
        (s.analysis?.scamCategory || '').toLowerCase().includes(q)
    );
  }
  return merged;
}

export async function deleteScanRecord(scanId: string) {
  try {
    const localRecords = (await surakshaStorage.getItem<any[]>(STORAGE_KEYS.SCAN_HISTORY)) || [];
    await surakshaStorage.setItem(
      STORAGE_KEYS.SCAN_HISTORY,
      localRecords.filter((s) => s.id !== scanId)
    );
  } catch {}
  try {
    return await request(`/scan/${scanId}`, { method: 'DELETE' });
  } catch {
    return null;
  }
}

// ==========================================
// EVIDENCE VAULT
// ==========================================
export async function fetchEvidenceVault(): Promise<EvidenceItem[]> {
  try {
    const data = await request('/evidence');
    return data.evidence || [];
  } catch {
    return [];
  }
}

export async function saveEvidenceToVault(evidenceData: Partial<EvidenceItem>): Promise<EvidenceItem> {
  const data = await request('/evidence', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(evidenceData),
  });
  return data.evidence;
}

export async function deleteEvidenceFromVault(id: string) {
  try {
    return await request(`/evidence/${id}`, { method: 'DELETE' });
  } catch {
    return null;
  }
}

// ==========================================
// AI ASSISTANT
// ==========================================
export async function sendAssistantMessage(
  message: string,
  sessionId = 'default',
  language = 'auto'
) {
  return await request(
    '/assistant/chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, sessionId, language }),
    },
    25000
  );
}

export async function fetchAssistantHistory(sessionId = 'default') {
  try {
    const data = await request(`/assistant/history?sessionId=${sessionId}`);
    return data.history || [];
  } catch {
    return [];
  }
}

export async function clearAssistantHistory(sessionId = 'default') {
  try {
    return await request(`/assistant/history?sessionId=${sessionId}`, { method: 'DELETE' });
  } catch {
    return null;
  }
}

// ==========================================
// PHONE & UPI INTELLIGENCE
// ==========================================
export async function lookupPhone(number: string) {
  return await request('/lookup/phone', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ number }),
  });
}

export async function reportPhone(number: string, category: string, description?: string) {
  return await request('/lookup/phone/report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ number, category, description }),
  });
}

export async function lookupUpi(upiId: string) {
  return await request('/lookup/upi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ upiId }),
  });
}

export async function reportUpi(upiId: string, category: string, description?: string) {
  return await request('/lookup/upi/report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ upiId, category, description }),
  });
}

// ==========================================
// AUTHENTICATION API
// ==========================================
export async function apiLogin(email: string, password: string) {
  return await request(
    '/auth/login',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    },
    30000
  );
}

export async function apiRegister(name: string, email: string, password: string) {
  return await request(
    '/auth/register',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    },
    30000
  );
}

export async function apiSendOtp(phone: string) {
  return await request('/auth/otp/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone }),
  });
}

export async function apiVerifyOtp(phone: string, otp: string) {
  return await request('/auth/otp/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, otp }),
  });
}

export async function apiGetMe() {
  return await request('/auth/me');
}

// ==========================================
// FAMILY CIRCLE API
// ==========================================
export async function fetchFamilyCircle() {
  return await request('/family');
}

export async function addFamilyMemberApi(member: {
  name: string;
  relation: string;
  phone: string;
  sharingLevel: string;
}) {
  return await request('/family', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(member),
  });
}

export async function updateFamilyMemberApi(
  id: string,
  updates: { protectionEnabled?: boolean; sharingLevel?: string }
) {
  return await request(`/family/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
}

export async function removeFamilyMemberApi(id: string) {
  return await request(`/family/${id}`, { method: 'DELETE' });
}

export async function notifyFamilyAlertApi(payload: {
  scamCategory: string;
  riskLevel: string;
  summary?: string;
}) {
  return await request('/family/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

// ==========================================
// CYBERCRIME COMPLAINT PREPARATION & TRACKING
// ==========================================
export async function fetchComplaintsApi() {
  return await request('/complaints');
}

export async function prepareComplaintDraftApi(payload: {
  incidentCategory: string;
  description: string;
  suspectContact?: string;
  suspectUrl?: string;
  transactionRef?: string;
  amountInr?: string;
}) {
  return await request('/complaints/prepare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function confirmComplaintPortalApi(id: string, acknowledgementNumber?: string) {
  return await request(`/complaints/${id}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ acknowledgementNumber: acknowledgementNumber || null }),
  });
}

export async function cancelComplaintDraftApi(id: string) {
  return await request(`/complaints/${id}/cancel`, { method: 'POST' });
}

export async function withdrawComplaintApi(id: string, reason?: string) {
  return await request(`/complaints/${id}/withdraw`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
}
