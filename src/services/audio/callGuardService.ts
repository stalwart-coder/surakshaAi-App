/**
 * Suraksha AI — Call Guard Service (Live Audio Analysis)
 *
 * MODE A: LIVE CALL GUARD
 * Records microphone in short chunks, sends to STT via backend,
 * then analyzes transcript for scam patterns.
 *
 * ANDROID REALITY:
 * - We can only capture microphone during active app foreground use.
 * - We CANNOT intercept actual phone call audio (Android 9+ blocks this).
 * - This works as a "parallel listener" — user puts phone on speaker, taps Guard.
 * - For WhatsApp/Telegram voice: user activates Guard BEFORE accepting.
 *
 * MODE B: AUDIO FILE SHARING
 * When user shares an audio/voice note to Suraksha AI from WhatsApp or Files,
 * we transcribe it and analyze for scam content.
 */
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { PermissionsAndroid, Platform } from 'react-native';
import { analyzeWithML } from '../mlNLP';
import { processThreatEvent } from '../alerts/threatAlertManager';
import { submitAudioScan } from '../api/apiClient';
import { SecurityAlert, AnalysisResult } from '../../types/security';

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

/** Transcribe audio file via the backend STT pipeline */
async function transcribeAudioChunk(uri: string): Promise<string> {
  try {
    // Use the shared apiClient submitAudioScan which:
    // 1. Resolves content:// URIs to local file:// paths
    // 2. Uses BACKEND_CANDIDATES (not hardcoded localhost)
    // 3. Polls for async STT completion
    const result = await submitAudioScan(
      { uri, name: 'chunk.m4a', type: 'audio/m4a' },
      'NO_HISTORY' // Don't persist intermediate Live Guard chunks
    );
    return result.inputContent || '';
  } catch {
    // STT unavailable — return empty, caller handles silence
    return '';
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
