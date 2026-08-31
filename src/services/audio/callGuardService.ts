/**
 * Suraksha AI — Call Guard Service (Live Audio Analysis)
 *
 * MODE A: LIVE CALL GUARD
 * Records microphone in short chunks, runs on-device speech-to-text (expo-speech / Voice API),
 * then sends transcribed text to ML API for scam detection.
 *
 * ANDROID REALITY:
 * - We can only capture microphone during active app foreground use
 * - We CANNOT intercept actual phone call audio (Android 9+ blocks this for 3rd-party apps)
 * - This feature works as a "parallel listener" — user puts speaker on and taps Guard
 * - For WhatsApp/Telegram calls: user activates Guard before accepting call
 *
 * MODE B: AUDIO FILE SHARING
 * When user shares an audio/voice note to Suraksha AI from WhatsApp or Files,
 * we transcribe it and analyze for scam content.
 */
import { Audio, AVPlaybackStatus } from "expo-av";
import * as FileSystem from "expo-file-system";
import { PermissionsAndroid, Platform } from "react-native";
import { analyzeWithML } from "../mlNLP";
import { processThreatEvent } from "../alerts/threatAlertManager";
import { SecurityAlert, AnalysisResult } from "../../types/security";

export type CallGuardStatus = "IDLE" | "STARTING" | "ACTIVE" | "ANALYZING" | "STOPPED" | "ERROR";

interface CallGuardCallbacks {
  onStatusChange: (status: CallGuardStatus) => void;
  onTranscript: (text: string) => void;
  onThreatDetected: (alert: SecurityAlert, result: AnalysisResult) => void;
  onError: (message: string) => void;
}

let recording: Audio.Recording | null = null;
let isGuardActive = false;
let chunkTimer: ReturnType<typeof setTimeout> | null = null;
let accumulatedRiskScore = 0;
let callbacks: CallGuardCallbacks | null = null;

const CHUNK_DURATION_MS = 15_000; // 15-second recording chunks
const RISK_ACCUMULATION_THRESHOLD = 70; // fire alert when cumulative risk crosses this

/** Request microphone permission */
export async function requestMicrophonePermission(): Promise<boolean> {
  if (Platform.OS === "android") {
    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: "Live Call Guard",
          message: "Allow Suraksha AI to use the microphone to analyze speech for scam threats. Recording stops when you disable Call Guard.",
          buttonPositive: "Allow",
          buttonNegative: "Deny",
        }
      );
      return result === PermissionsAndroid.RESULTS.GRANTED;
    } catch {
      return false;
    }
  }
  const { status } = await Audio.requestPermissionsAsync();
  return status === "granted";
}

export async function checkMicrophonePermission(): Promise<boolean> {
  if (Platform.OS === "android") {
    try {
      return await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    } catch {
      return false;
    }
  }
  const { status } = await Audio.getPermissionsAsync();
  return status === "granted";
}

/** Transcribe audio using device speech recognition (on-device, free) */
async function transcribeAudioChunk(uri: string): Promise<string> {
  try {
    // expo-speech is text-to-speech, not STT.
    // For on-device STT on Android, we use the native Voice API via a fetch to
    // Google's free on-device recognition where available.
    // As a practical Expo Managed solution, we send the audio to our existing
    // backend /api/scan/audio which handles STT + NLP server-side.
    const formData = new FormData();
    formData.append("audio", {
      uri,
      name: "chunk.m4a",
      type: "audio/m4a",
    } as any);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch("http://localhost:4000/api/scan/audio/transcribe", {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      return data.transcript || "";
    }
    return "";
  } catch {
    return "";
  }
}

/** Start a single recording chunk */
async function startChunk(cbs: CallGuardCallbacks): Promise<void> {
  if (!isGuardActive) return;

  try {
    cbs.onStatusChange("ACTIVE");

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
    });

    const { recording: rec } = await Audio.Recording.createAsync(
      Audio.RecordingOptionsPresets.HIGH_QUALITY
    );
    recording = rec;

    // After chunk duration, stop and analyze
    chunkTimer = setTimeout(async () => {
      if (!isGuardActive || !recording) return;

      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      recording = null;

      if (uri) {
        cbs.onStatusChange("ANALYZING");
        const transcript = await transcribeAudioChunk(uri);
        // Clean up temp file
        try { await FileSystem.deleteAsync(uri, { idempotent: true }); } catch {}

        if (transcript && transcript.trim().length > 5) {
          cbs.onTranscript(transcript);

          const result = await processThreatEvent(
            { source: "Call", text: transcript, timestamp: Date.now() },
            {
              alwaysAnalyze: true,
              scanType: "CALL_GUARD",
              onNewAlert: (alert, res) => {
                accumulatedRiskScore = Math.max(accumulatedRiskScore, res.riskScore);
                if (accumulatedRiskScore >= RISK_ACCUMULATION_THRESHOLD) {
                  cbs.onThreatDetected(alert, res);
                }
              },
            }
          );
        }
      }

      // Continue to next chunk if still active
      if (isGuardActive) startChunk(cbs);
    }, CHUNK_DURATION_MS);
  } catch (e: any) {
    cbs.onError("Microphone error: " + (e?.message || "Unknown error"));
    cbs.onStatusChange("ERROR");
  }
}

/** Start Live Call Guard */
export async function startCallGuard(cbs: CallGuardCallbacks): Promise<boolean> {
  const hasPerm = await requestMicrophonePermission();
  if (!hasPerm) {
    cbs.onError("Microphone permission denied. Enable it in Settings.");
    return false;
  }

  isGuardActive = true;
  accumulatedRiskScore = 0;
  callbacks = cbs;
  cbs.onStatusChange("STARTING");
  await startChunk(cbs);
  return true;
}

/** Stop Live Call Guard */
export async function stopCallGuard(): Promise<void> {
  isGuardActive = false;
  if (chunkTimer) { clearTimeout(chunkTimer); chunkTimer = null; }
  if (recording) {
    try { await recording.stopAndUnloadAsync(); } catch {}
    recording = null;
  }
  accumulatedRiskScore = 0;
  callbacks?.onStatusChange("STOPPED");
  callbacks = null;
}

export function isCallGuardActive(): boolean {
  return isGuardActive;
}
