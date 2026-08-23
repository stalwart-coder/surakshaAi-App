// Client API Service for Suraksha AI Real Backend Communication
import { AnalysisResult, EvidenceItem, ScanType, SecurityAlert } from '../../types/security';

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
  };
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

  const data = await request('/scan/image', {
    method: 'POST',
    body: formData,
  });

  return {
    ...data.result,
    id: data.scanId || `scan_${Date.now()}`,
    type: 'SCREENSHOT',
    inputContent: data.result.extractedText || '',
  };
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

  // Poll for background worker progress
  let completedResult = null;
  let attempts = 0;

  while (!completedResult && attempts < 25) {
    await new Promise((r) => setTimeout(r, 600));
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
    } catch (e) {}
  }

  if (!completedResult) {
    throw new Error('Audio analysis timed out.');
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
