/**
 * Suraksha AI — Unified On-Device Multilingual AI & Calibrated Hybrid Decision Engine
 *
 * Layer A1: Native Android ONNX Runtime (SurakshaMiniTransformer-INT8, 1.19 MB)
 *           via Kotlin SurakshaOnnxModule
 * Layer A2: Portable Sub-ms Character N-gram TF-IDF Logistic Regression
 *           (src/constants/tfidfCharModel.json, 173 KB, F1=0.9836)
 * Layer B : SurakshaNLP Deterministic Heuristic Engine (8 Categories, 7 Languages, 7 Tactics)
 * Layer C : Calibrated Explainable Hybrid Decision Combiner (outputs SCAM/SPAM/LEGITIMATE/UNCERTAIN)
 *
 * Runs 100% locally offline (including Airplane Mode) with zero Colab or server dependency.
 */
import { NativeModules, Platform } from 'react-native';
import tfidfModelData from '../../constants/tfidfCharModel.json';
import { AnalysisReason, AnalysisResult, RiskLevel, ScanType } from '../../types/security';
import { analyzeWithSurakshaNLP } from './surakshaNLP';
import { analyzeSuspiciousLink } from '../scanner/linkAnalyzer';

const { SurakshaOnnxModule } = NativeModules;

export interface NativeOnnxPrediction {
  success: boolean;
  probability: number;
  predictedLabel: 'SCAM' | 'LEGITIMATE' | 'UNCERTAIN';
  confidenceScore: number;
  inferenceTimeMs: number;
  modelVersion: string;
  architecture: string;
  loadedFrom: string;
  error?: string;
}

export interface OfflineModelStatus {
  nativeOnnxReady: boolean;
  version: string;
  architecture: string;
  datasetVersion?: string;
  loadedFrom: string;
  portableModelReady: boolean;
  portableModelVersion: string;
  supportedLanguages: string[];
  checksumSha256?: string;
  error?: string;
}

interface PortableTfIdfModel {
  version: string;
  type: string;
  intercept: number;
  threshold: number;
  features: Record<string, [number, number]>;
}

const PORTABLE_MODEL = tfidfModelData as unknown as PortableTfIdfModel;

/**
 * Exact sklearn TfidfVectorizer(analyzer='char_wb', ngram_range=(3, 4), lowercase=True)
 * extraction and sublinear L2-normalized dot product.
 */
export function predictWithPortableCharWB(text: string): {
  probability: number;
  matchedFeatures: number;
  inferenceTimeMs: number;
} {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const normalized = text.replace(/\s\s+/g, ' ').trim().toLowerCase();
  if (!normalized) {
    return { probability: 0.05, matchedFeatures: 0, inferenceTimeMs: 0 };
  }

  const ngramCounts: Record<string, number> = Object.create(null);
  const words = normalized.split(/\s+/);
  for (const rawWord of words) {
    if (!rawWord) continue;
    const padded = ` ${rawWord} `;
    for (const n of [3, 4]) {
      if (padded.length < n) continue;
      for (let i = 0; i <= padded.length - n; i++) {
        const gram = padded.slice(i, i + n);
        ngramCounts[gram] = (ngramCounts[gram] || 0) + 1;
      }
    }
  }

  const features = PORTABLE_MODEL.features;
  let normSq = 0;
  const weighted: Array<[number, number]> = [];
  for (const gram of Object.keys(ngramCounts)) {
    const entry = features[gram];
    if (!entry) continue;
    const tf = 1.0 + Math.log(ngramCounts[gram]);
    const tfidf = tf * entry[0];
    normSq += tfidf * tfidf;
    weighted.push([tfidf, entry[1]]);
  }

  const l2 = Math.sqrt(normSq) || 1.0;
  let z = PORTABLE_MODEL.intercept;
  for (const [tfidf, coef] of weighted) {
    z += (tfidf / l2) * coef;
  }
  const prob = 1.0 / (1.0 + Math.exp(-Math.max(-30, Math.min(30, z))));
  const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;

  return {
    probability: prob,
    matchedFeatures: weighted.length,
    inferenceTimeMs: Math.round(elapsed * 100) / 100,
  };
}

export async function invokeNativeOnnx(text: string): Promise<NativeOnnxPrediction | null> {
  if (Platform.OS !== 'android' || !SurakshaOnnxModule?.classifyText) {
    return null;
  }
  try {
    const res = await SurakshaOnnxModule.classifyText(text);
    if (res && res.success) {
      return res as NativeOnnxPrediction;
    }
    return null;
  } catch {
    return null;
  }
}

export async function getOfflineModelDiagnostics(): Promise<OfflineModelStatus> {
  const portableReady = Boolean(PORTABLE_MODEL?.features && Object.keys(PORTABLE_MODEL.features).length > 1000);
  if (Platform.OS === 'android' && SurakshaOnnxModule?.getModelStatus) {
    try {
      const st = await SurakshaOnnxModule.getModelStatus();
      return {
        nativeOnnxReady: Boolean(st.ready),
        version: st.version || 'Suraksha Offline Model v1.0',
        architecture: st.architecture || 'SurakshaMiniTransformer-INT8',
        datasetVersion: st.datasetVersion,
        loadedFrom: st.loadedFrom || 'apk_assets',
        portableModelReady: portableReady,
        portableModelVersion: PORTABLE_MODEL.version,
        supportedLanguages: st.supportedLanguages || ['English', 'Hindi', 'Hinglish', 'Gujarati', 'Bengali', 'Tamil'],
        checksumSha256: st.checksumSha256,
        error: st.error,
      };
    } catch (e: any) {
      return {
        nativeOnnxReady: false,
        version: 'Suraksha Offline Model v1.0',
        architecture: 'CharWB(3-4)-TFIDF-Linear (JS Fallback)',
        loadedFrom: 'js_bundle',
        portableModelReady: portableReady,
        portableModelVersion: PORTABLE_MODEL.version,
        supportedLanguages: ['English', 'Hindi', 'Hinglish', 'Gujarati', 'Bengali', 'Tamil'],
        error: e?.message || 'Native ONNX bridge error',
      };
    }
  }

  return {
    nativeOnnxReady: false,
    version: 'Suraksha Offline Model v1.0',
    architecture: 'CharWB(3-4)-TFIDF-Linear (Portable JS ML)',
    loadedFrom: 'js_bundle',
    portableModelReady: portableReady,
    portableModelVersion: PORTABLE_MODEL.version,
    supportedLanguages: ['English', 'Hindi', 'Hinglish', 'Gujarati', 'Bengali', 'Tamil'],
  };
}

function extractEntitiesFromText(text: string) {
  const urls = text.match(/https?:\/\/[^\s]+|www\.[^\s]+|bit\.ly\/[^\s]+|tinyurl\.com\/[^\s]+/gi) || [];
  const phoneNumbers = text.match(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g) || [];
  const upiIds = text.match(/[a-zA-Z0-9._-]+@[a-zA-Z0-9]+/g) || [];
  return {
    urls: Array.from(new Set(urls)),
    phoneNumbers: Array.from(new Set(phoneNumbers)),
    upiIds: Array.from(new Set(upiIds)),
  };
}

/**
 * Layer C Calibrated Hybrid Decision Engine:
 * Combines On-Device ONNX Transformer + Portable CharWB ML + SurakshaNLP Heuristics + URL Analysis.
 */
export async function runOfflineCombinedAnalysis(
  input: string,
  type: ScanType = 'TEXT',
  metadata?: { urlDomain?: string; callerNumber?: string }
): Promise<AnalysisResult> {
  const cleanInput = (input || '').trim();
  const [nativeRes, heuristicRes] = await Promise.all([
    invokeNativeOnnx(cleanInput),
    analyzeWithSurakshaNLP(cleanInput, type, metadata),
  ]);

  const portableRes = predictWithPortableCharWB(cleanInput);
  const extractedEntities = extractEntitiesFromText(cleanInput);

  // Evaluate embedded URLs if present
  let maxUrlRisk = 0;
  const urlReasons: AnalysisReason[] = [];
  for (const rawUrl of extractedEntities.urls.slice(0, 3)) {
    const linkEval = analyzeSuspiciousLink(rawUrl);
    if (linkEval.riskScore > maxUrlRisk) maxUrlRisk = linkEval.riskScore;
    if (linkEval.riskScore >= 40) {
      linkEval.reasons.forEach((r, idx) => {
        urlReasons.push({
          id: `embedded-url-${idx}`,
          title: r.title,
          description: `${rawUrl}: ${r.description}`,
          severity: r.severity,
          indicatorType: 'SUSPICIOUS_LINK',
        });
      });
    }
  }

  // Legitimate OTP / Delivery anti-false-positive check
  const hasBadUrl = maxUrlRisk >= 40 || /\.apk\b|bit\.ly|tinyurl/i.test(cleanInput);
  const isLegitOtpGuard =
    /\botp\b/i.test(cleanInput) &&
    /(do\s*not\s*share|never\s*share|not\s*share.*anyone)/i.test(cleanInput) &&
    !hasBadUrl;
  const isLegitDeliveryGuard =
    /\b(swiggy|zomato|amazon|flipkart|irctc|uber|ola|myntra)\b/i.test(cleanInput) &&
    /(order|package|delivery|delivered|pnr|trip|ride)/i.test(cleanInput) &&
    !/(customs|drugs|seized|penalty|police|arrest|fee|account\s*block)/i.test(cleanInput) &&
    !hasBadUrl;

  const hasNative = Boolean(nativeRes && nativeRes.success);
  const hasPortable = portableRes.matchedFeatures > 0;

  // Ensemble ML Probability (on-device ONNX weighted 0.55 + Char-WB weighted 0.45 when both present)
  let mlProb = 0.0;
  if (hasNative && hasPortable) {
    mlProb = nativeRes!.probability * 0.55 + portableRes.probability * 0.45;
  } else if (hasNative) {
    mlProb = nativeRes!.probability;
  } else if (hasPortable) {
    mlProb = portableRes.probability;
  }

  const hScoreNorm = heuristicRes.riskScore / 100.0;
  const hasStrongHeuristicRule = heuristicRes.riskScore >= 70 || heuristicRes.manipulationTactics.length >= 2 || maxUrlRisk >= 45;
  const isGujlishDetected = heuristicRes.detectedLanguages.some((l) => l.name.toLowerCase().includes('gujlish'));

  let calibratedScore: number;
  let classification: 'SCAM' | 'SPAM' | 'LEGITIMATE' | 'UNCERTAIN';
  let modelSourceLabel: 'ON-DEVICE ML' | 'HEURISTIC' | 'HYBRID';

  if (isLegitOtpGuard || isLegitDeliveryGuard) {
    calibratedScore = Math.min(18, Math.round(mlProb * 20));
    classification = 'LEGITIMATE';
    modelSourceLabel = hasNative || hasPortable ? 'HYBRID' : 'HEURISTIC';
  } else if (!hasNative && !hasPortable) {
    // Pure heuristic mode (e.g. single unknown short symbol)
    calibratedScore = heuristicRes.riskScore;
    classification = calibratedScore >= 60 ? 'SCAM' : calibratedScore >= 35 ? 'UNCERTAIN' : 'LEGITIMATE';
    modelSourceLabel = 'HEURISTIC';
  } else {
    modelSourceLabel = 'HYBRID';
    // Calibrated combination: ML probability + Heuristic signal + URL phishing signal
    const combinedProb = hasStrongHeuristicRule
      ? Math.max(hScoreNorm, mlProb * 0.55 + hScoreNorm * 0.45)
      : isGujlishDetected && heuristicRes.riskScore >= 40
      ? Math.max(hScoreNorm, mlProb * 0.4 + hScoreNorm * 0.6)
      : mlProb * 0.72 + hScoreNorm * 0.28;

    const urlBoost = maxUrlRisk >= 45 ? Math.max(combinedProb, maxUrlRisk / 100.0) : combinedProb;
    calibratedScore = Math.max(4, Math.min(99, Math.round(urlBoost * 100)));

    if (calibratedScore >= 62) {
      classification = hasStrongHeuristicRule || calibratedScore >= 72 ? 'SCAM' : 'SPAM';
    } else if (calibratedScore >= 38) {
      // Explicit uncertainty band — never assume ambiguous inputs are safe
      classification = 'UNCERTAIN';
    } else {
      classification = 'LEGITIMATE';
    }
  }

  let riskLevel: RiskLevel = 'SAFE';
  if (calibratedScore >= 85) riskLevel = 'CRITICAL';
  else if (calibratedScore >= 70) riskLevel = 'HIGH';
  else if (calibratedScore >= 38) riskLevel = 'SUSPICIOUS';
  else if (calibratedScore >= 20) riskLevel = 'LOW';

  const isScam = classification === 'SCAM' || classification === 'SPAM' || classification === 'UNCERTAIN';
  const combinedReasons = [...heuristicRes.reasons, ...urlReasons];

  if (hasNative || hasPortable) {
    combinedReasons.unshift({
      id: 'layer-a-ml-signal',
      title: hasNative
        ? `On-Device ONNX Transformer (${(mlProb * 100).toFixed(1)}% scam prob)`
        : `On-Device Multilingual ML (${(mlProb * 100).toFixed(1)}% scam prob)`,
      description:
        classification === 'UNCERTAIN'
          ? 'Model confidence is in the ambiguous uncertainty zone (38–61%). Do not trust blindly — verify independently.'
          : classification === 'LEGITIMATE'
          ? 'Offline multilingual ML and structural rules found no phishing or coercion markers.'
          : 'Offline multilingual ML model identified strong fraud probability reinforced by structural patterns.',
      severity: classification === 'LEGITIMATE' ? 'INFO' : classification === 'UNCERTAIN' ? 'WARNING' : 'DANGER',
      indicatorType: 'THREAT',
    });
  }

  const category =
    classification === 'LEGITIMATE'
      ? isLegitOtpGuard
        ? 'Verified Banking OTP Notice'
        : isLegitDeliveryGuard
        ? 'Verified Delivery Update'
        : 'Safe Communication'
      : heuristicRes.riskScore >= 40
      ? heuristicRes.scamCategory
      : classification === 'UNCERTAIN'
      ? 'Uncertain / Unverified Message'
      : 'ML-Flagged Cyber Scam / Spam';

  const inferenceMs = (nativeRes?.inferenceTimeMs || 0) + portableRes.inferenceTimeMs;
  const activeVersion = hasNative
    ? `${nativeRes!.architecture} (${nativeRes!.inferenceTimeMs.toFixed(1)}ms)`
    : `Suraksha-CharWB-Hybrid-v${PORTABLE_MODEL.version} (${portableRes.inferenceTimeMs.toFixed(1)}ms)`;

  const explanation =
    classification === 'UNCERTAIN'
      ? `Borderline risk score (${calibratedScore}%). Offline ML probability is ${(mlProb * 100).toFixed(1)}%. Treat cautiously and verify via official channels.`
      : classification === 'LEGITIMATE'
      ? `Offline hybrid evaluation classified this as LEGITIMATE (${calibratedScore}% risk score; ML scam probability ${(mlProb * 100).toFixed(1)}%).`
      : `${heuristicRes.categoryDescription} [On-Device ${modelSourceLabel}: ${(mlProb * 100).toFixed(1)}% ML probability, Score ${calibratedScore}%]`;

  return {
    ...heuristicRes,
    type,
    inputContent: cleanInput,
    riskScore: calibratedScore,
    riskLevel,
    scamCategory: category,
    isScam,
    reasons: combinedReasons,
    safeToRespond: classification === 'LEGITIMATE',
    source: hasNative || hasPortable ? 'hybrid' : 'offline_heuristic',
    modelVersion: activeVersion,
    classification,
    mlProbability: Math.round(mlProb * 10000) / 10000,
    modelSourceLabel,
    inferenceTimeMs: Math.round(inferenceMs * 100) / 100,
    extractedEntities,
    explanation,
    immediateAction:
      classification === 'UNCERTAIN'
        ? 'Borderline / Uncertain classification. Verify sender via official app or helpline 1930 before acting.'
        : heuristicRes.immediateAction,
  };
}
