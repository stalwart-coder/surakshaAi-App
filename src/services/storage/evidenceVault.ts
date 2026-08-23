import { EvidenceItem, RiskLevel, ScanType } from '../../types/security';

const STORAGE_KEY = 'suraksha_evidence_vault';

export const INITIAL_EVIDENCE_ITEMS: EvidenceItem[] = [
  {
    id: 'ev-101',
    caseReferenceId: 'SAI-EV-84920',
    title: 'Fake Mumbai Police Skype Call Screenshot & Log',
    scamCategory: 'Digital Arrest / Police Extortion',
    type: 'CALL_GUARD',
    content: 'Caller claimed DCP Mumbai Police rank and showed fake Maharashtra Police insignia on video call. Demanded ₹80,000 via UPI.',
    riskLevel: 'CRITICAL',
    dateAdded: 'Yesterday, 4:15 PM',
    notes: 'Caller Skype ID was @mumbai.cyber.police.official (fake). Caller disconnected when asked for official station landline.',
    tags: ['Digital Arrest', 'Police Impersonation', 'UPI Extortion'],
    isEncrypted: true
  },
  {
    id: 'ev-102',
    caseReferenceId: 'SAI-EV-71932',
    title: 'SBI YONO KYC Suspension Phishing SMS',
    scamCategory: 'Bank KYC Expiry & Account Block',
    type: 'TEXT',
    content: 'Dear Customer, aapka SBI YONO account block hone wala hai today. Turant KYC update karne ke liye iss link par click kare: http://sbi-secure-yono-update.in/verify',
    riskLevel: 'HIGH',
    dateAdded: '3 days ago',
    notes: 'Received from sender ID VK-SBINB-441. Link redirected to a fake credential harvester.',
    tags: ['SBI Phishing', 'SMS Blaster', 'Hinglish Scam'],
    isEncrypted: true
  }
];

let inMemoryEvidence = [...INITIAL_EVIDENCE_ITEMS];

export function getStoredEvidence(): EvidenceItem[] {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_EVIDENCE_ITEMS));
        return INITIAL_EVIDENCE_ITEMS;
      }
      return JSON.parse(raw);
    }
  } catch (e) {}
  return inMemoryEvidence;
}

export function saveEvidenceItem(item: Omit<EvidenceItem, 'id' | 'caseReferenceId' | 'dateAdded' | 'isEncrypted'>): EvidenceItem {
  const current = getStoredEvidence();
  const newItem: EvidenceItem = {
    ...item,
    id: `ev-${Date.now()}`,
    caseReferenceId: `SAI-EV-${Math.floor(10000 + Math.random() * 90000)}`,
    dateAdded: 'Just now',
    isEncrypted: true
  };
  const updated = [newItem, ...current];
  inMemoryEvidence = updated;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    }
  } catch (e) {}
  return newItem;
}

export function deleteEvidenceItem(id: string): void {
  const current = getStoredEvidence();
  const updated = current.filter((i) => i.id !== id);
  inMemoryEvidence = updated;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    }
  } catch (e) {}
}

