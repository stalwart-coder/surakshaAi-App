import AsyncStorage from '@react-native-async-storage/async-storage';
import { EvidenceItem } from '../../types/security';
import { sha256Hex } from '../../utils/crypto';

const STORAGE_KEY = 'suraksha_evidence_vault_v2';

export interface StoredEvidenceItem extends EvidenceItem {
  sha256Fingerprint?: string;
}

export async function getLocalEvidence(): Promise<StoredEvidenceItem[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveLocalEvidence(
  item: Omit<StoredEvidenceItem, 'id' | 'caseReferenceId' | 'dateAdded' | 'isEncrypted'> & {
    id?: string;
    caseReferenceId?: string;
    dateAdded?: string;
  }
): Promise<{ item: StoredEvidenceItem; isDuplicate: boolean }> {
  const current = await getLocalEvidence();
  const fpSource = (item.content || item.mediaUri || item.title || '').trim().toLowerCase();
  const sha256Fingerprint = item.sha256Fingerprint || sha256Hex(fpSource || String(Date.now()));

  const existing = current.find((e) => e.sha256Fingerprint === sha256Fingerprint);
  if (existing) {
    return { item: existing, isDuplicate: true };
  }

  const newItem: StoredEvidenceItem = {
    ...item,
    id: item.id || `ev-${Date.now()}`,
    caseReferenceId: item.caseReferenceId || `SAI-EV-${Math.floor(10000 + Math.random() * 90000)}`,
    dateAdded: item.dateAdded || new Date().toISOString().split('T')[0],
    isEncrypted: true,
    sha256Fingerprint,
  };

  const updated = [newItem, ...current];
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {}
  return { item: newItem, isDuplicate: false };
}

export async function deleteLocalEvidence(id: string): Promise<void> {
  const current = await getLocalEvidence();
  const updated = current.filter((i) => i.id !== id);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {}
}

export async function replaceLocalEvidence(items: StoredEvidenceItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {}
}
