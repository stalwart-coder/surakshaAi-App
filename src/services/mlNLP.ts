import { AnalysisResult, RiskLevel, ScanType, AnalysisReason, ManipulationTactic } from '../types/security';
import { analyzeWithSurakshaNLP, heuristicScan } from './ai/surakshaNLP';
import { runOfflineCombinedAnalysis } from './ai/offlineMLService';
import { detectLanguages } from './ai/languageDetector';
import { evaluateManipulationTactics } from './ai/socialEngineering';
import { SCAM_RULES } from '../constants/threatPatterns';

import { ML_API_BASE_URL, USE_ML_MODEL } from '../constants/config';

async function getApiUrl(): Promise<string | null> {
  if (!USE_ML_MODEL) return null;
  const envUrl =
    (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_ML_API_URL) ||
    ML_API_BASE_URL ||
    '';
  return envUrl.trim() ? envUrl.trim() : null;
}

export interface MLPredictResponse {
  risk_level: string; // "HIGH" | "SUSPICIOUS" | "SAFE" | "CRITICAL" | "LOW"
  confidence_score: number; // e.g. 92.4
  scam_category?: string; // "SCAM_DETECTED" | "SAFE" | string
  manipulation_tactics?: string[]; // ["Urgency", "Fear"]
  model_version?: string; // "SurakshaNLP-MuRIL-v1.0"
}

// Convert ML tactic strings into full UI ManipulationTactic objects
function mapMLTactics(tacticNames: string[] = [], text: string): ManipulationTactic[] {
  const heuristicTactics = evaluateManipulationTactics(text);
  if (!tacticNames || tacticNames.length === 0) {
    return heuristicTactics;
  }

  const result: ManipulationTactic[] = [];
  const knownTacticMap: Record<string, { name: string; intensity: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME'; description: string; icon: string }> = {
    urgency: {
      name: 'Urgency & Pressure Tactics',
      intensity: 'HIGH',
      description: 'Creates false panic and tight deadlines to force rapid compliance without thinking.',
      icon: 'alarm-outline',
    },
    fear: {
      name: 'Legal & Account Intimidation',
      intensity: 'EXTREME',
      description: 'Threatens severe consequences such as police action, account freeze, or power cut.',
      icon: 'warning-outline',
    },
    authority: {
      name: 'Authority & Institution Spoofing',
      intensity: 'HIGH',
      description: 'Pretends to be legitimate bank, government agency, or police authority.',
      icon: 'shield-half-outline',
    },
    dataextraction: {
      name: 'Credential & OTP Harvesting',
      intensity: 'EXTREME',
      description: 'Tricks victim into disclosing OTPs, banking PINs, or confidential credentials.',
      icon: 'key-outline',
    },
    isolation: {
      name: 'Isolation Strategy',
      intensity: 'HIGH',
      description: 'Instructs victim not to inform relatives, bank branch, or legal counsel.',
      icon: 'lock-closed-outline',
    },
  };

  for (const name of tacticNames) {
    const key = name.toLowerCase().replace(/[^a-z]/g, '');
    const matched = knownTacticMap[key];
    if (matched) {
      result.push({
        id: `ml-tactic-${key}-${Date.now()}`,
        name: matched.name,
        intensity: matched.intensity,
        description: matched.description,
        matchedSnippets: [name],
        icon: matched.icon,
      });
    } else {
      result.push({
        id: `ml-tactic-${key}-${Date.now()}`,
        name: name,
        intensity: 'HIGH',
        description: `Coercive pattern flagged by MuRIL AI: ${name}`,
        matchedSnippets: [name],
        icon: 'alert-circle-outline',
      });
    }
  }

  // Merge any extra heuristic tactics that were detected
  for (const ht of heuristicTactics) {
    if (!result.some((r) => r.name.toLowerCase() === ht.name.toLowerCase())) {
      result.push(ht);
    }
  }

  return result;
}

// Derive descriptive scam category and context from text & ML category
function deriveScamDetails(text: string, mlCategory?: string) {
  const clean = text.toLowerCase();
  let category = 'Cyber Phishing / Social Engineering';
  let description = 'MuRIL AI detected deceptive solicitation signatures in this message.';
  let impersonatedEntity: string | undefined;
  let officialSourceWarning: string | undefined;
  let officialHelpline = 'National Cyber Helpline: 1930';

  if (/sbi|yono|pnb|hdfc|icici|axis|bank|kyc|pan\s*card|aadhaar|block|suspend/i.test(clean)) {
    category = 'Urgent Bank KYC / Account Block Phishing';
    description = 'Impersonates official banking services demanding immediate KYC update to avoid account suspension.';
    impersonatedEntity = 'State Bank of India / Banking Institution';
    officialSourceWarning = 'RBI Advisory: Banks never demand PAN/KYC verification through third-party links or personal SMS.';
  } else if (/cbi|police|dcp|narcotics|arrest|skype|court|customs|warrant/i.test(clean)) {
    category = 'Digital Arrest / Police Extortion Threat';
    description = 'Coercive extortion scheme threatening false criminal warrants and video trial.';
    impersonatedEntity = 'Indian Law Enforcement / Cyber Police';
    officialSourceWarning = 'Police departments do not conduct digital trials or demand bail clearance via video calls.';
  } else if (/electricity|power|discom|pgvcl|dgvcl|bescom|light\s*cut|9:30/i.test(clean)) {
    category = 'Electricity Power Cut Discom Fraud';
    description = 'Fraudulent notice threatening immediate power disconnection unless paid to personal numbers.';
    impersonatedEntity = 'State Electricity Utility / DISCOM';
    officialSourceWarning = 'Power utilities never send disconnection threats from personal 10-digit mobile numbers.';
  } else if (/fedex|dhl|courier|customs|parcel|trai/i.test(clean)) {
    category = 'Courier / Customs Seizure';
    description = 'Fraudulent claim that an international parcel or SIM was seized to extort settlement fees.';
    impersonatedEntity = 'Courier / Customs / TRAI';
    officialSourceWarning = 'Customs and TRAI never settle investigations via instant UPI transfers.';
  } else if (/lottery|kbc|prize|winner|crore|lakh/i.test(clean)) {
    category = 'Lottery & Prize Advance-Fee';
    description = 'Fake lottery reward designed to harvest processing fees or bank access.';
    impersonatedEntity = 'Lottery / Prize Organization';
    officialSourceWarning = 'Legitimate lotteries never require advance registration fees via UPI.';
  } else if (/earn\s*₹?\d+\s*daily|youtube|prepaid\s*task|guaranteed\s*return|trading\s*bot/i.test(clean)) {
    category = 'Task / Part-Time Job / Crypto Scam';
    description = 'Lures victims with unrealistic daily task or trading returns before demanding upfront deposits.';
    officialSourceWarning = 'Never pay upfront deposits to unlock task commissions or job offers.';
  } else if (mlCategory && mlCategory !== 'SCAM_DETECTED' && mlCategory !== 'SAFE') {
    category = mlCategory;
  }

  return { category, description, impersonatedEntity, officialSourceWarning, officialHelpline };
}

// Main Offline-First ML NLP Scan Function
export async function analyzeWithML(
  input: string,
  type: ScanType = 'TEXT',
  metadata?: { urlDomain?: string; callerNumber?: string }
): Promise<AnalysisResult> {
  const cleanInput = input ? input.trim() : '';
  if (!cleanInput) {
    return heuristicScan(input, type, metadata);
  }

  // Primary Execution: Layer A (On-Device ONNX / Portable CharWB) + Layer B (SurakshaNLP) + Layer C (Hybrid Combiner)
  const offlineHybrid = await runOfflineCombinedAnalysis(cleanInput, type, metadata);

  // Optional remote inference ONLY if explicitly configured in EXPO_PUBLIC_ML_API_URL
  try {
    const apiUrl = await getApiUrl();
    if (!apiUrl) {
      return offlineHybrid;
    }

    const endpoint = apiUrl.endsWith('/predict') ? apiUrl : `${apiUrl.replace(/\/+$/, '')}/predict`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ text: cleanInput }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return offlineHybrid;
    }

    const data: MLPredictResponse = await response.json();

    // Map Risk Level
    let riskLevel: RiskLevel = 'SAFE';
    const normalizedRisk = (data.risk_level || 'SAFE').toUpperCase();
    if (normalizedRisk === 'CRITICAL') riskLevel = 'CRITICAL';
    else if (normalizedRisk === 'HIGH') riskLevel = 'HIGH';
    else if (normalizedRisk === 'SUSPICIOUS' || normalizedRisk === 'MEDIUM') riskLevel = 'SUSPICIOUS';
    else if (normalizedRisk === 'LOW') riskLevel = 'LOW';
    else if (normalizedRisk === 'SAFE') riskLevel = 'SAFE';
    else if (data.confidence_score >= 85) riskLevel = 'HIGH';
    else if (data.confidence_score >= 50) riskLevel = 'SUSPICIOUS';

    const riskScore = Math.round(Number(data.confidence_score) || (riskLevel === 'HIGH' ? 92 : riskLevel === 'SUSPICIOUS' ? 65 : 10));
    const isScam = riskLevel !== 'SAFE' && riskScore >= 40;

    const detectedLanguages = detectLanguages(cleanInput);
    const tactics = mapMLTactics(data.manipulation_tactics, cleanInput);
    const scamDetails = deriveScamDetails(cleanInput, data.scam_category);

    // Build structured reasons
    const reasons: AnalysisReason[] = [];
    if (tactics.some((t) => t.name.toLowerCase().includes('urgency'))) {
      reasons.push({
        id: `ml-r-urgency-${Date.now()}`,
        title: 'High Psychological Urgency Detected',
        description: 'Message imposes rapid time constraints to prevent independent verification.',
        severity: 'DANGER',
        indicatorType: 'URGENCY',
      });
    }
    if (tactics.some((t) => t.name.toLowerCase().includes('fear') || t.name.toLowerCase().includes('intimidat'))) {
      reasons.push({
        id: `ml-r-fear-${Date.now()}`,
        title: 'Account / Legal Threat Trigger',
        description: 'Contains coercive intimidation regarding immediate account suspension or legal action.',
        severity: 'DANGER',
        indicatorType: 'THREAT',
      });
    }
    if (scamDetails.impersonatedEntity) {
      reasons.push({
        id: `ml-r-imp-${Date.now()}`,
        title: `Impersonation of ${scamDetails.impersonatedEntity}`,
        description: 'Unauthorized entity mimicry detected by MuRIL multilingual classification engine.',
        severity: 'WARNING',
        indicatorType: 'IMPERSONATION',
      });
    }

    if (reasons.length === 0) {
      if (isScam) {
        reasons.push({
          id: `ml-r-scam-${Date.now()}`,
          title: 'MuRIL Neural Threat Signature Match',
          description: `Deep learning model classified input as ${riskLevel} risk (${riskScore}% confidence).`,
          severity: 'DANGER',
          indicatorType: 'URGENCY',
        });
      } else {
        reasons.push({
          id: `ml-r-safe-${Date.now()}`,
          title: 'No Malicious Identifiers Found',
          description: 'MuRIL transformer model identified safe conversational structure.',
          severity: 'INFO',
          indicatorType: 'FINANCIAL',
        });
      }
    }

    // Step-by-step actionable safety playbook
    const stepByStepPlaybook: string[] = [];
    let immediateAction = 'No immediate action required. Content is classified as safe.';

    if (riskLevel === 'CRITICAL' || riskLevel === 'HIGH') {
      immediateAction = 'Do not click links or share OTPs. Verify directly through official channels.';
      stepByStepPlaybook.push('Do NOT click any URL links or download APK files attached to this message.');
      stepByStepPlaybook.push('Never disclose your NetBanking password, OTP, or UPI PIN.');
      stepByStepPlaybook.push('Verify your genuine account standing inside your official banking or utility app.');
      stepByStepPlaybook.push('Report suspicious SMS by forwarding to 1909 or dial National Cyber Helpline 1930.');
    } else if (riskLevel === 'SUSPICIOUS') {
      immediateAction = 'Exercise caution. Verify the sender identity before taking requested action.';
      stepByStepPlaybook.push('Check whether sender is using a personal unverified phone number.');
      stepByStepPlaybook.push('Avoid sharing confidential banking or personal information.');
    }

    return {
      id: `scan-ml-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type,
      inputContent: cleanInput,
      riskScore,
      riskLevel,
      scamCategory: isScam ? scamDetails.category : 'Safe Communication',
      categoryDescription: isScam ? scamDetails.description : 'Standard message containing no deceptive triggers.',
      isScam,
      detectedLanguages,
      manipulationTactics: tactics,
      reasons,
      impersonatedEntity: scamDetails.impersonatedEntity,
      officialSourceWarning: scamDetails.officialSourceWarning,
      officialHelpline: scamDetails.officialHelpline,
      immediateAction,
      stepByStepPlaybook,
      safeToRespond: riskLevel === 'SAFE',
      source: 'ml_model',
      modelVersion: data.model_version || 'SurakshaNLP-MuRIL-v1.0',
      explanation: isScam
        ? `SurakshaNLP MuRIL AI classified this content with ${riskScore}% scam confidence. Key manipulation tactics: ${tactics.map((t) => t.name).join(', ') || 'Urgency/Threat'}.`
        : 'MuRIL AI detected no threat patterns or coercive tactics.',
    };
  } catch {
    // Offline or remote error: return full on-device Layer A+B+C analysis seamlessly
    return offlineHybrid;
  }
}

// Export common aliases so existing and new callers work seamlessly
export const scanTextWithML = analyzeWithML;
export const analyzeTextWithML = analyzeWithML;
export { heuristicScan, analyzeWithSurakshaNLP };
export default analyzeWithML;
