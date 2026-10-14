// Suraksha AI — API Client
// Communicates with the Suraksha AI backend when reachable.
// Falls back to on-device heuristic ML for text analysis.
// Always surfaces honest errors — never returns SAFE on failure.
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import { AnalysisResult, EvidenceItem } from '../../types/security';
import { analyzeWithML } from '../mlNLP';

// ==========================================
// BACKEND URL CONFIGURATION
// Set PRODUCTION_BACKEND_URL to a deployed backend.
// e.g. 'https://suraksha-ai.railway.app/api'
// When empty/unreachable, the app uses on-device analysis.
// ==========================================
const PRODUCTION_BACKEND_URL = ''; // Set to deployed URL when available

const BACKEND_CANDIDATES: string[] = [
  ...(PRODUCTION_BACKEND_URL ? [PRODUCTION_BACKEND_URL] : []),
  // No LAN dev IPs here — they cause 12s hangs on production devices.
  // Add a deployed URL to PRODUCTION_BACKEND_URL above to enable server-side OCR/STT.
];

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
  const headers: Record<string, string> = {
    'x-user-id': currentUserId,
    ...(options.headers as Record<string, string>),
  };

  if (activeAuthToken) {
    headers['Authorization'] = `Bearer ${activeAuthToken}`;
  }

  for (const base of BACKEND_CANDIDATES) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const res = await fetch(`${base}${endpoint}`, {
        ...options,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (res.ok) {
        return await res.json();
      }

      // Server returned an error response — surface it
      let errBody: any = {};
      try { errBody = await res.json(); } catch {}
      throw new Error(errBody.error || `Server error (${res.status})`);
    } catch (e: any) {
      if (e.name === 'AbortError') continue; // Timed out — try next
      if (e.message && !e.message.includes('fetch') && !e.message.includes('Network') && e.name !== 'AbortError') {
        // Server returned a real error — re-throw immediately
        if (!e.message.includes('Failed to fetch') && !e.message.includes('Network request failed')) {
          throw e;
        }
      }
      // Network error — try next candidate
    }
  }

  throw new Error('BACKEND_UNREACHABLE');
}

// ==========================================
// TEXT SCAN — with on-device fallback
// ==========================================
export async function submitTextScan(text: string, privacyPreference = 'SAVE_HISTORY'): Promise<AnalysisResult> {
  try {
    const data = await request('/scan/text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, privacyPreference }),
    });

    return {
      ...data.result,
      id: data.scanId || `scan_${Date.now()}`,
      type: 'TEXT',
      inputContent: text,
      source: data.result?.source || 'ml_model',
    };
  } catch (e: any) {
    if (e.message === 'BACKEND_UNREACHABLE') {
      // Use on-device heuristic ML — genuinely works offline
      return await analyzeWithML(text, 'TEXT');
    }
    throw e;
  }
}

// ==========================================
// LINK SCAN — honest failure when backend down
// ==========================================
export async function submitLinkScan(url: string, privacyPreference = 'SAVE_HISTORY'): Promise<AnalysisResult> {
  try {
    const data = await request('/scan/link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, privacyPreference }),
    });

    return {
      ...data.result,
      id: data.scanId || `scan_${Date.now()}`,
      type: 'LINK',
      inputContent: url,
    };
  } catch (e: any) {
    if (e.message === 'BACKEND_UNREACHABLE') {
      throw new Error('Link analysis requires an internet connection to the Suraksha AI server. Please check your connection and try again.');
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
      // Resolve content:// URI to a local file:// path Android can actually read
      const ext = imageBlobOrBase64.name?.includes('.') ? '.' + imageBlobOrBase64.name.split('.').pop() : '.jpg';
      const resolvedUri = await resolveAndroidUri(imageBlobOrBase64.uri, ext);
      formData.append('image', {
        uri: resolvedUri,
        name: imageBlobOrBase64.name || 'screenshot.jpg',
        type: imageBlobOrBase64.type || 'image/jpeg',
      } as any);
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

    return {
      ...data.result,
      id: data.scanId || `scan_${Date.now()}`,
      type: 'SCREENSHOT',
      inputContent: data.result.extractedText || userEditedText || '',
      source: data.result?.source || 'ml_model',
    };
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
      // Resolve content:// URI to a local file:// path Android can actually read
      const ext = audioBlobOrFile.name?.includes('.') ? '.' + audioBlobOrFile.name.split('.').pop() : '.m4a';
      const resolvedUri = await resolveAndroidUri(audioBlobOrFile.uri, ext);
      formData.append('audio', {
        uri: resolvedUri,
        name: audioBlobOrFile.name || 'recording.m4a',
        type: audioBlobOrFile.type || 'audio/m4a',
      } as any);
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

    return {
      ...completedResult,
      id: scanId,
      type: 'CALL_GUARD',
      inputContent: completedResult.transcript?.text || '',
    };
  } catch (e: any) {
    if (e.message === 'BACKEND_UNREACHABLE') {
      throw new Error('Audio analysis requires an internet connection to the Suraksha AI server. Please check your connection and try again.');
    }
    throw e;
  }
}

// ==========================================
// SCAN HISTORY
// ==========================================
export async function fetchScanHistory(type?: string, search?: string, riskLevel?: string) {
  try {
    let endpoint = '/scans?';
    if (type) endpoint += `type=${type}&`;
    if (search) endpoint += `search=${encodeURIComponent(search)}&`;
    if (riskLevel) endpoint += `riskLevel=${riskLevel}&`;

    const data = await request(endpoint);
    return data.scans || [];
  } catch {
    return []; // Return empty — don't throw on history fetch failure
  }
}

export async function deleteScanRecord(scanId: string) {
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
export async function sendAssistantMessage(message: string, sessionId = 'default') {
  return await request('/assistant/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sessionId }),
  });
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
