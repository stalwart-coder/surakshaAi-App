// Client API Service for Suraksha AI Real Backend Communication
import { AnalysisResult, EvidenceItem, ScanType, SecurityAlert } from '../../types/security';
import { analyzeWithML } from '../mlNLP';

const API_BASE_URLS = [
  'http://localhost:4000/api',
  'http://192.168.29.111:4000/api',
];

let activeAuthToken: string | null = null;
let currentUserId: string = 'guest_user';

export function setAuthToken(token: string | null, userId: string = 'guest_user') {
  activeAuthToken = token;
  currentUserId = userId;
}

async function request(endpoint: string, options: RequestInit = {}) {
  const headers: Record<string, string> = {
    'x-user-id': currentUserId,
    ...(options.headers as Record<string, string>),
  };

  if (activeAuthToken) {
    headers['Authorization'] = `Bearer ${activeAuthToken}`;
  }

  for (const base of API_BASE_URLS) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      const res = await fetch(`${base}${endpoint}`, {
        ...options,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (res.ok) {
        return await res.json();
      }
    } catch (e) {
      // Continue to next available URL
    }
  }

  throw new Error(`Failed to reach backend service for ${endpoint}`);
}

// ==========================================
// REAL SCANNING API CLIENT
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
  } catch (e) {
    // If backend server is unreachable or offline, directly run MuRIL ML NLP with heuristic fallback
    return await analyzeWithML(text, 'TEXT');
  }
}

export async function submitLinkScan(url: string, privacyPreference = 'SAVE_HISTORY'): Promise<AnalysisResult> {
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
}

export async function submitImageScan(
  imageBlobOrBase64: { uri: string; name: string; type: string } | Blob,
  privacyPreference = 'SAVE_HISTORY',
  userEditedText?: string
): Promise<AnalysisResult> {
  try {
    const formData = new FormData();
    if ('uri' in imageBlobOrBase64) {
      formData.append('image', {
        uri: imageBlobOrBase64.uri,
        name: imageBlobOrBase64.name || 'screenshot.png',
        type: imageBlobOrBase64.type || 'image/png',
      } as any);
    } else {
      formData.append('image', imageBlobOrBase64, 'screenshot.png');
    }

    formData.append('privacyPreference', privacyPreference);
    if (userEditedText) {
      formData.append('userEditedText', userEditedText);
    }

    // Use raw fetch to catch non-2xx responses and surface error messages
    let data: any = null;
    for (const base of ['http://localhost:4000/api', 'http://192.168.29.111:4000/api']) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s for OCR
        const headers: Record<string, string> = { 'x-user-id': 'guest_user' };
        if (activeAuthToken) headers['Authorization'] = `Bearer ${activeAuthToken}`;

        const res = await fetch(`${base}/scan/image`, {
          method: 'POST',
          headers,
          body: formData,
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        const body = await res.json();
        if (!res.ok) {
          // Throw the backend's specific error message (no text found, unsupported format, etc.)
          throw new Error(body.error || `Image scan failed (${res.status})`);
        }
        data = body;
        break;
      } catch (innerErr: any) {
        // Only retry network errors, not backend errors
        if (innerErr.message && !innerErr.message.includes('fetch') && !innerErr.message.includes('abort')) {
          throw innerErr; // Backend returned a real error — surface it
        }
      }
    }

    if (!data) throw new Error('Could not reach analysis backend.');

    return {
      ...data.result,
      id: data.scanId || `scan_${Date.now()}`,
      type: 'SCREENSHOT',
      inputContent: data.result.extractedText || userEditedText || '',
      source: data.result?.source || 'ml_model',
    };
  } catch (e: any) {
    // If it's a backend-sourced error (OCR failure, no text, etc.), re-throw
    const msg = (e?.message || '').toLowerCase();
    if (msg.includes('text') || msg.includes('ocr') || msg.includes('format') || msg.includes('large') || msg.includes('empty')) {
      throw e;
    }
    // True network failure — fall back to ML with user-provided text
    if (userEditedText && userEditedText.trim()) {
      return await analyzeWithML(userEditedText, 'SCREENSHOT');
    }
    throw new Error('network');
  }
}

export async function submitAudioScan(
  audioBlobOrFile: { uri: string; name: string; type: string } | Blob,
  privacyPreference = 'SAVE_HISTORY',
  onProgress?: (step: string, progress: number) => void
): Promise<AnalysisResult> {
  const formData = new FormData();
  if ('uri' in audioBlobOrFile) {
    formData.append('audio', {
      uri: audioBlobOrFile.uri,
      name: audioBlobOrFile.name || 'recording.mp3',
      type: audioBlobOrFile.type || 'audio/mpeg',
    } as any);
  } else {
    formData.append('audio', audioBlobOrFile, 'recording.mp3');
  }

  formData.append('privacyPreference', privacyPreference);

  onProgress?.('Uploading audio securely to backend...', 15);

  const initial = await request('/scan/audio', {
    method: 'POST',
    body: formData,
  });

  const scanId = initial.scanId;

  // Poll for background worker progress (max 2 minutes = 40 * 3s)
  let completedResult = null;
  let failedError: string | null = null;
  let attempts = 0;

  while (!completedResult && !failedError && attempts < 40) {
    await new Promise((r) => setTimeout(r, 3000)); // 3s between polls (AssemblyAI can take 30-60s)
    attempts++;

    try {
      const statusData = await request(`/scan/${scanId}/status`);
      if (statusData.progress) {
        onProgress?.(statusData.currentStep || 'Processing...', statusData.progress);
      }

      if (statusData.status === 'COMPLETE' && statusData.result) {
        completedResult = statusData.result;
        break;
      }

      if (statusData.status === 'FAILED') {
        failedError = statusData.error || 'Audio processing failed.';
        break;
      }
    } catch (e) {}
  }

  if (failedError) {
    throw new Error(failedError); // Surface the actual backend error (STT unavailable, empty transcript, etc.)
  }

  if (!completedResult) {
    throw new Error('timeout');
  }

  return {
    ...completedResult,
    id: scanId,
    type: 'CALL_GUARD',
    inputContent: completedResult.transcript?.text || '',
  };
}

export async function fetchScanHistory(type?: string, search?: string, riskLevel?: string) {
  let endpoint = '/scans?';
  if (type) endpoint += `type=${type}&`;
  if (search) endpoint += `search=${encodeURIComponent(search)}&`;
  if (riskLevel) endpoint += `riskLevel=${riskLevel}&`;

  const data = await request(endpoint);
  return data.scans || [];
}

export async function deleteScanRecord(scanId: string) {
  return await request(`/scan/${scanId}`, { method: 'DELETE' });
}

// ==========================================
// EVIDENCE VAULT CLIENT
// ==========================================

export async function fetchEvidenceVault(): Promise<EvidenceItem[]> {
  const data = await request('/evidence');
  return data.evidence || [];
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
  return await request(`/evidence/${id}`, { method: 'DELETE' });
}

// ==========================================
// AI ASSISTANT CLIENT
// ==========================================

export async function sendAssistantMessage(message: string, sessionId = 'default') {
  return await request('/assistant/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sessionId }),
  });
}

export async function fetchAssistantHistory(sessionId = 'default') {
  const data = await request(`/assistant/history?sessionId=${sessionId}`);
  return data.history || [];
}

export async function clearAssistantHistory(sessionId = 'default') {
  return await request(`/assistant/history?sessionId=${sessionId}`, { method: 'DELETE' });
}

// ==========================================
// PHONE & UPI INTELLIGENCE CLIENT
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
