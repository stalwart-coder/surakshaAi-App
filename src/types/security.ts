export type RiskLevel = 'SAFE' | 'LOW' | 'SUSPICIOUS' | 'HIGH' | 'CRITICAL';

export type ScanType = 'TEXT' | 'LINK' | 'SCREENSHOT' | 'PHONE' | 'CALL_GUARD';

export interface ManipulationTactic {
  id: string;
  name: string;
  intensity: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
  description: string;
  matchedSnippets: string[];
  icon: string;
}

export interface AnalysisReason {
  id: string;
  title: string;
  description: string;
  severity: 'INFO' | 'WARNING' | 'DANGER';
  indicatorType: 'URGENCY' | 'IMPERSONATION' | 'THREAT' | 'SUSPICIOUS_LINK' | 'FINANCIAL' | 'ISOLATION' | 'GRAMMAR_TRAP';
}

export interface DetectedLanguage {
  name: string;
  code: string;
  percentage: number;
  scriptType: 'Latin (Hinglish/Romanized)' | 'Devanagari' | 'Gujarati' | 'Bengali' | 'Tamil' | 'Mixed';
}

export interface AnalysisResult {
  id: string;
  timestamp: string;
  type: ScanType;
  inputContent: string;
  rawSource?: string;
  riskScore: number; // 0 to 100
  riskLevel: RiskLevel;
  scamCategory: string;
  categoryDescription: string;
  isScam: boolean;
  detectedLanguages: DetectedLanguage[];
  manipulationTactics: ManipulationTactic[];
  reasons: AnalysisReason[];
  impersonatedEntity?: string;
  officialSourceWarning?: string;
  officialHelpline?: string;
  immediateAction: string;
  stepByStepPlaybook: string[];
  safeToRespond: boolean;
  source?: 'ml_model' | 'offline_heuristic';
  modelVersion?: string;
  explanation?: string;
  communityReportCount?: number;
  urlAnalysis?: {
    domain: string;
    isBrandMismatch: boolean;
    isShortened: boolean;
    hasPunycode: boolean;
    suspiciousSubdomains: string[];
    safePreviewUrl: string;
  };
  phoneAnalysis?: {
    number: string;
    carrier: string;
    location: string;
    spamScore: number;
    reportSummary: string;
    verifiedBusinessName?: string;
  };
}

export interface SecurityAlert {
  id: string;
  title: string;
  category: string;
  riskLevel: RiskLevel;
  summary: string;
  timestamp: string;
  sourceType: ScanType;
  isRead: boolean;
  isReported: boolean;
  evidenceSaved: boolean;
  fullAnalysisId?: string;
  /** Full ML analysis result linked to this alert (auto-detection only) */
  analysisResult?: AnalysisResult;
  /** Display name of the source (phone number, app name, etc.) */
  sourceName?: string;
}

export interface EvidenceItem {
  id: string;
  title: string;
  scamCategory: string;
  type: ScanType;
  content: string;
  mediaUri?: string;
  riskLevel: RiskLevel;
  dateAdded: string;
  notes?: string;
  tags: string[];
  caseReferenceId: string;
  isEncrypted: boolean;
}

export interface FamilyContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  avatarBg: string;
  protectionEnabled: boolean;
  sharingLevel: 'ALERT_ONLY' | 'CATEGORY_ONLY' | 'FULL_ANALYSIS';
  lastActive: string;
  recentAlertCount: number;
}

export interface ThreatEncyclopediaEntry {
  id: string;
  title: string;
  hindiTitle?: string;
  gujaratiTitle?: string;
  category: string;
  severity: 'MODERATE' | 'HIGH' | 'CRITICAL';
  howItWorks: string[];
  commonPhrases: { text: string; lang: string; meaning: string }[];
  warningSigns: string[];
  immediateCountermeasures: string[];
  realisticSampleScenario: string;
  victimTargetGroup: string;
  officialAdvisorySource: string;
}

export interface UserPreferences {
  theme: 'dark' | 'light' | 'system';
  language: 'en' | 'hi' | 'gu';
  largeText: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  soundFeedback: boolean;
  hapticSimulation: boolean;
  smartProtection: boolean;
  cloudSync: boolean;
  permissions: {
    messages: boolean;
    notifications: boolean;
    camera: boolean;
    storage: boolean;
    microphone: boolean;
  };
}
