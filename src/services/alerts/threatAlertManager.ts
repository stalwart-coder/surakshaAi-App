/**
 * Suraksha AI — Central Threat Alert Manager
 * Every automatic detection (SMS, notification, clipboard, audio) routes through here.
 * Handles: deduplication, user-friendly messages, notification posting, in-app alert creation.
 */
import { analyzeWithML } from "../mlNLP";
import { preFilterMessage, hashMessage } from "../scanner/preFilter";
import { postScamNotification, ScamNotificationPayload } from "./notificationService";
import { surakshaStorage, STORAGE_KEYS } from "../storage/asyncStorage";
import { AnalysisResult, ScanType, SecurityAlert } from "../../types/security";

const DEDUPE_WINDOW_MS = 60 * 1000; // 60 seconds — same message within this window is skipped
const MAX_HASH_STORE = 200; // keep last 200 message hashes

export type AlertSource = "SMS" | "WhatsApp" | "Telegram" | "Clipboard" | "Call" | "Audio";

export interface ThreatAlertEvent {
  source: AlertSource;
  text: string;
  timestamp: number;
  senderHint?: string; // phone number or app name
}

interface StoredHash {
  hash: string;
  ts: number;
}

/** Convert ML riskLevel to plain user-facing language */
function riskToUserMessage(result: AnalysisResult, source: AlertSource): string {
  const category = result.scamCategory || "Suspicious content";
  switch (result.riskLevel) {
    case "CRITICAL":
      return `⚠️ This ${source} message is a HIGH-RISK scam. ${category}. Do NOT share OTP, UPI PIN, or click any links.`;
    case "HIGH":
      return `This ${source} message shows strong scam signals (${category}). Please verify before responding.`;
    case "SUSPICIOUS":
      return `This ${source} message contains suspicious patterns. Be cautious — it may be a scam.`;
    default:
      return `No immediate threat detected in this ${source} message.`;
  }
}

/** Check if this message hash was seen recently (deduplication) */
async function isRecentDuplicate(hash: string): Promise<boolean> {
  const stored = await surakshaStorage.getItem<StoredHash[]>(STORAGE_KEYS.NOTIF_HASHES) || [];
  const now = Date.now();
  const recent = stored.find((h) => h.hash === hash && now - h.ts < DEDUPE_WINDOW_MS);
  return !!recent;
}

/** Record a message hash to prevent reprocessing */
async function recordHash(hash: string): Promise<void> {
  const stored = await surakshaStorage.getItem<StoredHash[]>(STORAGE_KEYS.NOTIF_HASHES) || [];
  const updated = [{ hash, ts: Date.now() }, ...stored].slice(0, MAX_HASH_STORE);
  await surakshaStorage.setItem(STORAGE_KEYS.NOTIF_HASHES, updated);
}

/** Create a SecurityAlert object for the in-app alerts list */
function buildSecurityAlert(result: AnalysisResult, source: AlertSource, senderHint?: string): SecurityAlert {
  return {
    id: `auto-alert-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: `${source} — ${result.scamCategory || "Suspicious Message"}`,
    category: result.scamCategory || "Scam",
    riskLevel: result.riskLevel as any,
    summary: result.immediateAction || riskToUserMessage(result, source),
    timestamp: "Just now",
    sourceType: (source === "Call" ? "CALL_GUARD" : "TEXT") as any,
    isRead: false,
    isReported: false,
    evidenceSaved: false,
    analysisResult: result,
    sourceName: senderHint,
  };
}

/**
 * Main entry point — analyze any automatically detected content.
 * Returns the alert if threat detected, null if safe or filtered.
 */
export async function processThreatEvent(
  event: ThreatAlertEvent,
  options: {
    alwaysAnalyze?: boolean; // bypass pre-filter
    scanType?: ScanType;
    onNewAlert?: (alert: SecurityAlert, result: AnalysisResult) => void;
  } = {}
): Promise<{ alert: SecurityAlert; result: AnalysisResult } | null> {
  const { text, source, timestamp, senderHint } = event;
  const { alwaysAnalyze = false, scanType = "TEXT", onNewAlert } = options;

  if (!text || text.trim().length < 5) return null;

  // Step 1: Deduplication
  const hash = hashMessage(text);
  if (await isRecentDuplicate(hash)) return null;
  await recordHash(hash);

  // Step 2: Pre-filter (saves ML API calls for harmless messages)
  const filterResult = preFilterMessage(text, alwaysAnalyze);
  if (!filterResult.shouldAnalyze) return null;

  // Step 3: ML API analysis (with heuristic fallback built into analyzeWithML)
  let result: AnalysisResult;
  try {
    result = await analyzeWithML(text, scanType);
  } catch {
    return null;
  }

  // Step 4: Only alert if risk is meaningful
  if (result.riskLevel === "SAFE" || result.riskLevel === "LOW") return null;

  // Step 5: Build alert object
  const alert = buildSecurityAlert(result, source, senderHint);

  // Step 6: Fire Android notification based on risk level
  if (result.riskLevel === "CRITICAL" || result.riskLevel === "HIGH" || result.riskLevel === "SUSPICIOUS") {
    const notifPayload: ScamNotificationPayload = {
      source,
      riskLevel: result.riskLevel === "SUSPICIOUS" ? "SUSPICIOUS" : result.riskLevel,
      scamCategory: result.scamCategory || "Suspicious Content",
      summary: riskToUserMessage(result, source),
      scanId: result.id,
      immediateAction: result.immediateAction,
    };
    await postScamNotification(notifPayload);
  }

  // Step 7: Callback to update in-app store
  onNewAlert?.(alert, result);

  return { alert, result };
}
