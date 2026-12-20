/**
 * Suraksha AI — Centralized Live Call Guard & Audio Recording Manager
 *
 * Fixes "Only one Recording object can be prepared at a given time" by:
 * - Serializing all expo-av Audio.Recording prepare/start/stop/unload operations
 *   through a strict async mutex queue.
 * - Guaranteeing release of any existing recording object before creating a new one.
 * - Handling screen unmount, AppState backgrounding, permission revocation,
 *   audio interruptions, and repeated start/stop taps cleanly.
 * - Surfacing real transcription/analysis results and honest errors (never silent failures).
 *
 * Android privacy note:
 * - User-initiated foreground microphone capture only (requires speakerphone).
 * - Android 9+ restricts internal cellular call audio capture by third-party apps.
 */
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { AppState, AppStateStatus, PermissionsAndroid, Platform } from 'react-native';
import { processThreatEvent } from '../alerts/threatAlertManager';
import { submitAudioScan } from '../api/apiClient';
import { AnalysisResult, SecurityAlert } from '../../types/security';

export type CallGuardStatus =
  | 'IDLE'
  | 'STARTING'
  | 'ACTIVE'
  | 'ANALYZING'
  | 'STOPPED'
  | 'ERROR';

export interface CallGuardCallbacks {
  onStatusChange: (status: CallGuardStatus) => void;
  onTranscript: (text: string) => void;
  onAnalysisResult?: (result: AnalysisResult) => void;
  onThreatDetected: (alert: SecurityAlert, result: AnalysisResult) => void;
  onError: (message: string) => void;
}

const CHUNK_DURATION_MS = 8_000; // 8-second foreground audio chunks
const RISK_ALERT_THRESHOLD = 45;

let activeRecording: Audio.Recording | null = null;
let isGuardActive = false;
let sessionEpoch = 0;
let chunkTimer: ReturnType<typeof setTimeout> | null = null;
let accumulatedRiskScore = 0;
let callbacks: CallGuardCallbacks | null = null;
let appStateSub: { remove: () => void } | null = null;
let operationLock: Promise<void> = Promise.resolve();

function runSerialized<T>(fn: () => Promise<T>): Promise<T> {
  const next = operationLock.then(fn, fn);
  operationLock = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

/** Request microphone permission explicitly from user */
export async function requestMicrophonePermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: 'Live Call Guard',
          message:
            'Allow Suraksha AI to use your microphone while Live Call Guard is active on speakerphone.',
          buttonPositive: 'Allow',
          buttonNegative: 'Not Now',
        }
      );
      return result === PermissionsAndroid.RESULTS.GRANTED;
    } catch {
      return false;
    }
  }
  const { status } = await Audio.requestPermissionsAsync();
  return status === 'granted';
}

export async function checkMicrophonePermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    try {
      return await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    } catch {
      return false;
    }
  }
  const { status } = await Audio.getPermissionsAsync();
  return status === 'granted';
}

/** Safely stop & release any active Audio.Recording instance */
async function releaseActiveRecording(): Promise<string | null> {
  const rec = activeRecording;
  activeRecording = null;
  if (!rec) return null;

  let uri: string | null = null;
  try {
    uri = rec.getURI();
  } catch {}
  try {
    const status = await rec.getStatusAsync();
    if (status.isRecording || status.canRecord || !status.isDoneRecording) {
      await rec.stopAndUnloadAsync();
    }
  } catch {
    try {
      await rec.stopAndUnloadAsync();
    } catch {}
  }
  try {
    if (!uri) uri = rec.getURI();
  } catch {}
  return uri;
}

async function analyzeChunkAudio(uri: string): Promise<AnalysisResult> {
  return await submitAudioScan(
    { uri, name: `call_guard_${Date.now()}.m4a`, type: 'audio/m4a' },
    'NO_HISTORY'
  );
}

async function processChunkAndContinue(epoch: number): Promise<void> {
  if (!isGuardActive || epoch !== sessionEpoch) return;

  let uri: string | null = null;
  try {
    uri = await runSerialized(async () => releaseActiveRecording());
  } catch {}

  if (!isGuardActive || epoch !== sessionEpoch) {
    if (uri) FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
    return;
  }

  if (uri) {
    callbacks?.onStatusChange('ANALYZING');
    try {
      const scanResult = await analyzeChunkAudio(uri);
      const transcript = (scanResult.inputContent || '').trim();

      if (transcript.length > 0 && isGuardActive && epoch === sessionEpoch) {
        callbacks?.onTranscript(transcript);
        callbacks?.onAnalysisResult?.(scanResult);

        const eventRes = await processThreatEvent(
          { source: 'Call', text: transcript, timestamp: Date.now() },
          { alwaysAnalyze: true, scanType: 'CALL_GUARD' }
        );

        const finalResult = eventRes?.result || scanResult;
        const effectiveScore = Math.max(scanResult.riskScore || 0, finalResult.riskScore || 0);
        accumulatedRiskScore = Math.max(accumulatedRiskScore, effectiveScore);

        if (effectiveScore >= RISK_ALERT_THRESHOLD && eventRes?.alert) {
          callbacks?.onThreatDetected(eventRes.alert, finalResult);
        }
      }
    } catch (err: any) {
      const rawMsg = String(err?.message || '').toLowerCase();
      // Ignore silent empty-speech chunks cleanly; surface genuine service/network errors
      if (!rawMsg.includes('detect clear speech') && !rawMsg.includes('empty')) {
        const friendly = rawMsg.includes('internet') || rawMsg.includes('unreachable')
          ? 'Could not reach the speech analysis service. Check your internet connection.'
          : err?.message || "We couldn't analyse this audio clip right now.";
        callbacks?.onError(friendly);
      }
    } finally {
      FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
    }
  }

  if (isGuardActive && epoch === sessionEpoch) {
    await startSingleChunk(epoch);
  }
}

async function startSingleChunk(epoch: number): Promise<void> {
  if (!isGuardActive || epoch !== sessionEpoch) return;

  const hasPerm = await checkMicrophonePermission();
  if (!hasPerm) {
    isGuardActive = false;
    callbacks?.onError('Microphone permission is required for Live Call Guard.');
    callbacks?.onStatusChange('ERROR');
    return;
  }

  try {
    await runSerialized(async () => {
      if (!isGuardActive || epoch !== sessionEpoch) return;

      // Guarantee previous recorder is completely unloaded before preparing a new one
      const leftoverUri = await releaseActiveRecording();
      if (leftoverUri) {
        FileSystem.deleteAsync(leftoverUri, { idempotent: true }).catch(() => {});
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );

      if (!isGuardActive || epoch !== sessionEpoch) {
        activeRecording = recording;
        const staleUri = await releaseActiveRecording();
        if (staleUri) {
          FileSystem.deleteAsync(staleUri, { idempotent: true }).catch(() => {});
        }
        return;
      }

      activeRecording = recording;
    });

    if (!isGuardActive || epoch !== sessionEpoch) return;

    callbacks?.onStatusChange('ACTIVE');

    if (chunkTimer) clearTimeout(chunkTimer);
    chunkTimer = setTimeout(() => {
      processChunkAndContinue(epoch);
    }, CHUNK_DURATION_MS);
  } catch (e: any) {
    await runSerialized(async () => {
      const uri = await releaseActiveRecording();
      if (uri) FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
    });
    isGuardActive = false;
    callbacks?.onError(
      'Unable to start microphone monitoring right now. Close any other recording app and try again.'
    );
    callbacks?.onStatusChange('ERROR');
  }
}

function attachAppStateGuard() {
  detachAppStateGuard();
  appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
    if (nextState !== 'active' && isGuardActive) {
      stopCallGuard();
    }
  });
}

function detachAppStateGuard() {
  if (appStateSub) {
    appStateSub.remove();
    appStateSub = null;
  }
}

/** Start Live Call Guard safely (prevents duplicate concurrent starts) */
export async function startCallGuard(cbs: CallGuardCallbacks): Promise<boolean> {
  if (isGuardActive) {
    callbacks = cbs;
    return true;
  }

  const hasPerm = await requestMicrophonePermission();
  if (!hasPerm) {
    cbs.onError('Microphone access was denied. Enable it in Android Settings to use Live Call Guard.');
    cbs.onStatusChange('ERROR');
    return false;
  }

  sessionEpoch += 1;
  const currentEpoch = sessionEpoch;
  isGuardActive = true;
  accumulatedRiskScore = 0;
  callbacks = cbs;
  attachAppStateGuard();
  cbs.onStatusChange('STARTING');

  await startSingleChunk(currentEpoch);
  return isGuardActive;
}

/** Stop Live Call Guard and release the microphone cleanly */
export async function stopCallGuard(): Promise<void> {
  sessionEpoch += 1;
  isGuardActive = false;
  detachAppStateGuard();

  if (chunkTimer) {
    clearTimeout(chunkTimer);
    chunkTimer = null;
  }

  await runSerialized(async () => {
    const uri = await releaseActiveRecording();
    if (uri) {
      FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
    }
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
      });
    } catch {}
  });

  accumulatedRiskScore = 0;
  const cb = callbacks;
  callbacks = null;
  cb?.onStatusChange('STOPPED');
}

export function isCallGuardActive(): boolean {
  return isGuardActive;
}
