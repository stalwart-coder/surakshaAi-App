/**
 * Suraksha AI — Clipboard Monitor
 * Checks clipboard content when app comes to foreground.
 * If suspicious text is detected, prompts user to analyze it.
 *
 * This is a fully functional approach in Expo Managed workflow.
 * Privacy: clipboard is only read when app is in foreground (user is actively using it).
 */
import * as Clipboard from "expo-clipboard";
import { AppState, AppStateStatus } from "react-native";
import { preFilterMessage } from "../scanner/preFilter";
import { hashMessage } from "../scanner/preFilter";

let lastClipboardHash = "";
let appStateSubscription: any = null;

export type ClipboardCheckResult =
  | { detected: true; text: string; suspicionScore: number; matchedSignals: string[] }
  | { detected: false };

/**
 * Check current clipboard content for scam signals.
 * Returns the text and suspicion score if suspicious, otherwise null.
 */
export async function checkClipboard(): Promise<ClipboardCheckResult> {
  try {
    const text = await Clipboard.getStringAsync();
    if (!text || text.trim().length < 10) return { detected: false };

    const hash = hashMessage(text);
    if (hash === lastClipboardHash) return { detected: false }; // already showed
    lastClipboardHash = hash;

    const filterResult = preFilterMessage(text, false);
    if (!filterResult.shouldAnalyze) return { detected: false };

    return {
      detected: true,
      text: text.trim(),
      suspicionScore: filterResult.suspicionScore,
      matchedSignals: filterResult.matchedSignals,
    };
  } catch {
    return { detected: false };
  }
}

/**
 * Start monitoring clipboard on app foreground transitions.
 * onDetected is called when suspicious clipboard content is found.
 */
export function startClipboardMonitor(
  onDetected: (result: { text: string; suspicionScore: number; matchedSignals: string[] }) => void
) {
  // Check immediately when monitor starts
  checkClipboard().then((result) => {
    if (result.detected) onDetected(result);
  });

  // Listen for app coming back to foreground
  appStateSubscription = AppState.addEventListener("change", async (nextState: AppStateStatus) => {
    if (nextState === "active") {
      const result = await checkClipboard();
      if (result.detected) onDetected(result);
    }
  });
}

/** Stop clipboard monitor */
export function stopClipboardMonitor() {
  if (appStateSubscription) {
    appStateSubscription.remove();
    appStateSubscription = null;
  }
}
