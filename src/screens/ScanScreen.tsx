import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';
import { ScanType, AnalysisResult } from '../types/security';
import {
  generateSafeCallResponse,
  CallResponseStrategy,
} from '../services/ai/callResponseEngine';
import {
  SharedIncomingContent,
  isNotificationAccessGranted,
  openNotificationAccessSettings,
} from '../services/native/notificationListenerModule';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING } from '../theme/tokens';
import { LoadingState, PrimaryButton, ScanInput } from '../components/ui';
import {
  submitTextScan,
  submitLinkScan,
  submitImageScan,
  submitAudioScan,
  submitQrScan,
  lookupPhone,
  lookupUpi,
  reportPhone,
  reportUpi,
} from '../services/api/apiClient';
import { showAlert } from '../utils/alerts';
import {
  startCallGuard,
  stopCallGuard,
  isCallGuardActive,
  checkMicrophonePermission,
  CallGuardStatus,
} from '../services/audio/callGuardService';

interface ScanScreenProps {
  initialType?: ScanType;
  initialQuery?: string;
  sharedContent?: SharedIncomingContent | null;
  onScanComplete: (result: AnalysisResult) => void;
}

export const ScanScreen: React.FC<ScanScreenProps> = ({
  initialType = 'TEXT',
  initialQuery = '',
  sharedContent,
  onScanComplete,
}) => {
  const { incrementScanStats } = useSecurity();
  const { colors, isDark } = useTheme();

  const mapScanTypeToVector = (t: ScanType): 'TEXT' | 'LINK' | 'IMAGE' | 'AUDIO' | 'PHONE' | 'QR' =>
    t === 'SCREENSHOT'
      ? 'IMAGE'
      : t === 'CALL_GUARD'
      ? 'AUDIO'
      : t === 'PHONE' || t === 'UPI'
      ? 'PHONE'
      : t === 'QR'
      ? 'QR'
      : t === 'LINK'
      ? 'LINK'
      : 'TEXT';

  const [activeVector, setActiveVector] = useState<'TEXT' | 'LINK' | 'IMAGE' | 'AUDIO' | 'PHONE' | 'QR'>(
    mapScanTypeToVector(initialType)
  );
  const [textInput, setTextInput] = useState('');
  const [linkInput, setLinkInput] = useState(initialType === 'LINK' ? initialQuery : '');
  const [qrInput, setQrInput] = useState(initialType === 'QR' ? initialQuery : '');
  const [isScanning, setIsScanning] = useState(false);
  const [currentStepMessage, setCurrentStepMessage] = useState('Initializing AI heuristics...');
  const [progressPercent, setProgressPercent] = useState(0);
  const [hasNotificationAccess, setHasNotificationAccess] = useState<boolean | null>(null);

  // Phone / UPI Lookup State
  const [phoneInput, setPhoneInput] = useState(initialType === 'PHONE' ? initialQuery : '');
  const [phoneIsLoading, setPhoneIsLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportCategory, setReportCategory] = useState('Bank / KYC Scam');
  const [reportDescription, setReportDescription] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [phoneReport, setPhoneReport] = useState<{
    number: string;
    isUpi: boolean;
    riskScore: number | null;
    flagCount: number | null;
    carrier: string | null;
    state: string | null;
    category: string | null;
    isSpam: boolean;
    noReports: boolean;
  } | null>(null);

  // Live Call Guard state
  const [liveGuardStatus, setLiveGuardStatus] = useState<CallGuardStatus>('IDLE');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [liveAnalysis, setLiveAnalysis] = useState<AnalysisResult | null>(null);
  const [lastAnalysisAt, setLastAnalysisAt] = useState<string | null>(null);
  const [liveGuardError, setLiveGuardError] = useState<string | null>(null);
  const [micPermission, setMicPermission] = useState<boolean | null>(null);
  const [isTogglingGuard, setIsTogglingGuard] = useState(false);
  const [companionStrategy, setCompanionStrategy] = useState<CallResponseStrategy | null>(null);
  const [isSpeakingReply, setIsSpeakingReply] = useState(false);
  const [sessionSeconds, setSessionSeconds] = useState(0);

  // Track monitoring session duration
  useEffect(() => {
    if (liveGuardStatus !== 'ACTIVE' && liveGuardStatus !== 'ANALYZING') {
      setSessionSeconds(0);
      return;
    }
    const timer = setInterval(() => setSessionSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [liveGuardStatus]);

  // Release microphone & TTS whenever leaving ScanScreen
  useEffect(() => {
    checkMicrophonePermission().then(setMicPermission).catch(() => {});
    return () => {
      Speech.stop();
      if (isCallGuardActive()) {
        stopCallGuard().catch(() => {});
      }
    };
  }, []);

  // Sync initialType and initialQuery when navigating with pre-filled parameters
  useEffect(() => {
    const mapped = mapScanTypeToVector(initialType);
    setActiveVector(mapped);
    if (initialQuery) {
      if (mapped === 'LINK') setLinkInput(initialQuery);
      else if (mapped === 'PHONE') setPhoneInput(initialQuery);
      else if (mapped === 'QR') setQrInput(initialQuery);
      else if (mapped === 'TEXT') setTextInput(initialQuery);
    }
  }, [initialType, initialQuery]);

  // Check notification permission status
  useEffect(() => {
    isNotificationAccessGranted().then((granted) => {
      setHasNotificationAccess(granted);
    });
  }, []);

  // Automatic Shared Content Detection & Processing (from Android Share)
  useEffect(() => {
    if (sharedContent) {
      if (sharedContent.type === 'TEXT') {
        setActiveVector('TEXT');
        const text = sharedContent.text || '';
        if (text.trim().length > 2) {
          handleStartTextScan(text);
        }
      } else if (sharedContent.type === 'LINK') {
        setActiveVector('LINK');
        const link = sharedContent.text || sharedContent.url || '';
        if (link.trim().length > 3) {
          handleStartLinkScan(link);
        }
      } else if (sharedContent.type === 'IMAGE' && sharedContent.uri) {
        setActiveVector('IMAGE');
        handleStartImageScan(sharedContent.uri, sharedContent.fileName || 'shared_image.jpg');
      } else if (sharedContent.type === 'AUDIO' && sharedContent.uri) {
        setActiveVector('AUDIO');
        const audioObj = {
          name: sharedContent.fileName || 'Shared Audio.m4a',
          size: 'Shared Recording',
          uri: sharedContent.uri,
          mimeType: sharedContent.mimeType || 'audio/m4a',
        };
        handleStartAudioScan(audioObj);
      }
    }
  }, [sharedContent]);

  // Handle Scanning Text
  const handleStartTextScan = async (textToScan: string) => {
    if (!textToScan.trim()) return;
    setIsScanning(true);
    setCurrentStepMessage('Parsing dialect & Indian extortion indicators...');
    setProgressPercent(35);

    try {
      const result = await submitTextScan(textToScan, 'SAVE_HISTORY');
      setProgressPercent(80);
      setCurrentStepMessage('Evaluating against Scam Intelligence DB...');
      setTimeout(() => {
        setProgressPercent(100);
        setTimeout(() => {
          setIsScanning(false);
          incrementScanStats(result.isScam, false);
          onScanComplete(result);
        }, 300);
      }, 300);
    } catch (e: any) {
      setIsScanning(false);
      showAlert('Scan Unavailable', e?.message || 'Could not complete analysis.');
    }
  };

  // Handle Scanning QR Payload (never auto-opens URLs or initiates payments)
  const handleStartQrScan = async (rawData: string) => {
    if (!rawData.trim()) return;
    setIsScanning(true);
    setCurrentStepMessage('Decoding QR payload and checking for phishing or fraud UPI IDs...');
    setProgressPercent(45);

    try {
      const result = await submitQrScan(rawData, 'SAVE_HISTORY');
      setProgressPercent(100);
      setIsScanning(false);
      incrementScanStats(result.isScam, /^https?:\/\//i.test(rawData.trim()));
      onScanComplete(result);
    } catch (e: any) {
      setIsScanning(false);
      showAlert('QR Scan Failed', e?.message || 'Could not analyze this QR payload.');
    }
  };

  // Handle Scanning Link
  const handleStartLinkScan = async (urlToScan: string) => {
    if (!urlToScan.trim()) return;
    setIsScanning(true);
    setCurrentStepMessage('Inspecting DNS, homograph spoofing & phishing indicators...');
    setProgressPercent(45);

    try {
      const result = await submitLinkScan(urlToScan, 'SAVE_HISTORY');
      setProgressPercent(85);
      setCurrentStepMessage('Checking National Phishing Database...');
      setTimeout(() => {
        setProgressPercent(100);
        setTimeout(() => {
          setIsScanning(false);
          incrementScanStats(result.isScam, true);
          onScanComplete(result);
        }, 300);
      }, 300);
    } catch (e: any) {
      setIsScanning(false);
      showAlert('Scan Unavailable', e?.message || 'Could not complete link inspection.');
    }
  };

  // Pick and scan image from gallery or camera
  const handlePickImage = async (source: 'gallery' | 'camera') => {
    try {
      let result;
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Permission Required', 'Please enable camera access.');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          quality: 0.85,
          allowsEditing: false,
        });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          quality: 0.85,
          allowsEditing: false,
        });
      }

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        handleStartImageScan(asset.uri, asset.fileName || `image_${Date.now()}.jpg`);
      }
    } catch {
      Alert.alert('Could not open picker', 'Please try again.');
    }
  };

  // Handle Scanning Image
  const handleStartImageScan = async (targetUri: string, targetName: string) => {
    setIsScanning(true);
    setCurrentStepMessage('Extracting text with Multilingual OCR...');
    setProgressPercent(30);

    try {
      const result = await submitImageScan(
        {
          uri: targetUri,
          name: targetName || 'image.jpg',
          type: 'image/jpeg',
        },
        'SAVE_HISTORY'
      );

      setProgressPercent(100);
      setIsScanning(false);
      incrementScanStats(result.isScam, false);
      onScanComplete(result);
    } catch (e: any) {
      setIsScanning(false);
      const msg = e?.message || '';
      if (msg.toLowerCase().includes('empty') || msg.toLowerCase().includes('no text') || msg.toLowerCase().includes('readable')) {
        showAlert(
          'No Text Found',
          msg || "We couldn't find readable text in this image. Try a clearer screenshot."
        );
      } else {
        showAlert(
          'Image Analysis Failed',
          msg || 'Could not process this image. Please check backend connectivity.'
        );
      }
    }
  };

  // Pick real audio file (ensures Live Call Guard is stopped first so sessions never collide)
  const handlePickAudioFile = async () => {
    try {
      if (isCallGuardActive()) {
        await stopCallGuard();
        setLiveGuardStatus('STOPPED');
      }
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/*', 'audio/mpeg', 'audio/wav', 'audio/x-m4a', 'audio/ogg', 'audio/aac'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      handleStartAudioScan({
        name: asset.name,
        uri: asset.uri,
        mimeType: asset.mimeType || 'audio/mpeg',
      });
    } catch {
      showAlert('Could not open file picker', 'Please try again.');
    }
  };

  // Handle Scanning Audio
  const handleStartAudioScan = async (targetFile: { uri: string; name: string; mimeType: string }) => {
    setIsScanning(true);
    setProgressPercent(15);
    setCurrentStepMessage('Uploading audio file securely to STT engine...');

    try {
      const result = await submitAudioScan(
        {
          uri: targetFile.uri,
          name: targetFile.name,
          type: targetFile.mimeType,
        },
        'SAVE_HISTORY',
        (step, pct) => {
          setCurrentStepMessage(step);
          setProgressPercent(pct);
        }
      );
      setIsScanning(false);
      incrementScanStats(result.isScam, false);
      onScanComplete(result);
    } catch (e: any) {
      setIsScanning(false);
      showAlert(
        'Audio Analysis Failed',
        e?.message || 'Could not process this audio file. Please check connection and try again.'
      );
    }
  };

  // Handle Phone & UPI Lookup
  const handleStartPhoneLookup = async (targetNum = phoneInput) => {
    const trimmed = targetNum.trim();
    if (!trimmed) return;

    setLookupError(null);
    setPhoneReport(null);

    const isUpi = trimmed.includes('@');
    if (isUpi) {
      if (!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/.test(trimmed)) {
        setLookupError('Invalid UPI ID format. Example: name@okhdfcbank');
        return;
      }
    } else {
      const digits = trimmed.replace(/\D/g, '');
      if (digits.length < 7 || digits.length > 15) {
        setLookupError('Please enter a valid 10-digit mobile number or UPI ID (name@bank).');
        return;
      }
    }

    setPhoneIsLoading(true);
    try {
      const data = isUpi ? await lookupUpi(trimmed) : await lookupPhone(trimmed);
      if (data && data.found) {
        setPhoneReport({
          number: isUpi ? data.upiId || trimmed : trimmed,
          isUpi,
          riskScore: data.riskScore ?? null,
          flagCount: data.reportCount ?? 1,
          carrier: data.carrier || null,
          state: data.region || null,
          category: data.category || null,
          isSpam: (data.riskScore || 0) >= 50,
          noReports: false,
        });
      } else {
        setPhoneReport({
          number: trimmed,
          isUpi,
          riskScore: null,
          flagCount: 0,
          carrier: null,
          state: null,
          category: null,
          isSpam: false,
          noReports: true,
        });
      }
    } catch (e: any) {
      setLookupError(
        e?.message === 'BACKEND_UNREACHABLE'
          ? 'Registry lookup requires connection to the Suraksha AI backend server.'
          : e?.message || 'Lookup failed. Please try again.'
      );
    } finally {
      setPhoneIsLoading(false);
    }
  };

  const handleSubmitIdentifierReport = async () => {
    const trimmed = phoneInput.trim();
    if (!trimmed) return;
    const isUpi = trimmed.includes('@');
    setReportSubmitting(true);
    try {
      if (isUpi) {
        await reportUpi(trimmed, reportCategory, reportDescription);
      } else {
        await reportPhone(trimmed, reportCategory, reportDescription);
      }
      showAlert('Report Submitted', 'Thank you. Your community fraud report has been saved to the registry.');
      setShowReportForm(false);
      setReportDescription('');
      await handleStartPhoneLookup(trimmed);
    } catch (e: any) {
      showAlert('Report Failed', e?.message || 'Could not submit report.');
    } finally {
      setReportSubmitting(false);
    }
  };

  // Toggle Live Microphone Guard (guarded against duplicate taps)
  const toggleLiveGuard = async () => {
    if (isTogglingGuard) return;
    setIsTogglingGuard(true);
    try {
      if (isCallGuardActive()) {
        await stopCallGuard();
        setLiveGuardStatus('STOPPED');
      } else {
        setLiveGuardError(null);
        const started = await startCallGuard({
          onStatusChange: (status) => setLiveGuardStatus(status),
          onTranscript: (t) => setLiveTranscript(t),
          onAnalysisResult: (res) => {
            setLiveAnalysis(res);
            setCompanionStrategy(generateSafeCallResponse(res.inputContent || '', res.riskScore));
            setLastAnalysisAt(
              new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            );
            setLiveGuardError(null);
            if (res.isScam) {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
            }
          },
          onThreatDetected: (_alert, res) => {
            setLiveAnalysis(res);
            setCompanionStrategy(generateSafeCallResponse(res.inputContent || '', res.riskScore));
            setLastAnalysisAt(
              new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            );
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
          },
          onError: (err) => {
            setLiveGuardError(err);
          },
        });
        const granted = await checkMicrophonePermission();
        setMicPermission(granted);
        if (!started) {
          setLiveGuardStatus('ERROR');
        }
      }
    } finally {
      setIsTogglingGuard(false);
    }
  };

  const handlePasteText = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text) {
        setTextInput(text);
      } else {
        showAlert('Clipboard Empty', 'Copy a suspicious message first, then tap Paste.');
      }
    } catch {
      showAlert('Clipboard Unavailable', 'Could not read clipboard contents.');
    }
  };

  const handlePasteLink = async () => {
    try {
      const link = await Clipboard.getStringAsync();
      if (link) {
        setLinkInput(link.trim());
      } else {
        showAlert('Clipboard Empty', 'Copy a link first, then tap Paste.');
      }
    } catch {
      showAlert('Clipboard Unavailable', 'Could not read clipboard contents.');
    }
  };

  // Scanning State Screen Overlay
  if (isScanning) {
    return (
      <View style={[styles.scanningContainer, { backgroundColor: colors.background }]}>
        <LoadingState
          message={activeVector === 'LINK' ? 'Inspecting link...' : 'Analysing message...'}
          subMessage={currentStepMessage}
        />
      </View>
    );
  }

  const vectorTabs: { id: typeof activeVector; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { id: 'TEXT', label: 'Message', icon: 'chatbox-ellipses-outline' },
    { id: 'LINK', label: 'Link', icon: 'link-outline' },
    { id: 'IMAGE', label: 'Screenshot', icon: 'image-outline' },
    { id: 'QR', label: 'QR Code', icon: 'qr-code-outline' },
    { id: 'AUDIO', label: 'Audio', icon: 'mic-outline' },
    { id: 'PHONE', label: 'Number / UPI', icon: 'call-outline' },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Screen Header */}
      <View style={styles.topHeader}>
        <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>Scam Detection</Text>
        <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 2 }]}>
          Check suspicious messages, links, screenshots, audio, or payment IDs.
        </Text>
      </View>

      {/* Notification Access Prompt when missing on Android */}
      {hasNotificationAccess === false && (
        <View
          style={[
            styles.permissionBanner,
            { backgroundColor: colors.warningSoft, borderColor: colors.warningBorder },
          ]}
        >
          <Ionicons name="notifications-outline" size={20} color={colors.warning} />
          <View style={{ flex: 1 }}>
            <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>
              Enable automatic notification checks
            </Text>
            <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 2 }]}>
              Allow Notification Access in Android Settings to screen incoming WhatsApp, Telegram, and SMS alerts.
            </Text>
            <TouchableOpacity onPress={() => openNotificationAccessSettings()} style={{ marginTop: 6 }}>
              <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>
                Open Notification Settings
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Segmented Vector Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsRow}
        style={styles.tabsScroll}
      >
        {vectorTabs.map((tab) => {
          const isActive = activeVector === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setActiveVector(tab.id)}
              activeOpacity={0.75}
              style={[
                styles.tabButton,
                {
                  backgroundColor: isActive ? colors.primary : colors.card,
                  borderColor: isActive ? colors.primary : colors.border,
                },
              ]}
            >
              <Ionicons
                name={tab.icon}
                size={15}
                color={isActive ? '#FFFFFF' : colors.textSecondary}
              />
              <Text
                style={[
                  TYPOGRAPHY.subTextMedium,
                  { color: isActive ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* ── VECTOR 2B: QR CODE SCANNER ── */}
      {activeVector === 'QR' && (
        <View style={[styles.vectorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.vectorHeader}>
            <View style={[styles.vectorIconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="qr-code-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.vectorTitle, { color: colors.text }]}>Scan a QR Code</Text>
              <Text style={[styles.vectorSub, { color: colors.textSecondary }]}>
                Inspect UPI payment QRs, URLs, and text payloads safely
              </Text>
            </View>
          </View>

          <View style={[styles.lookupInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, marginBottom: 10 }]}>
            <Ionicons name="qr-code-outline" size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
            <TextInput
              value={qrInput}
              onChangeText={setQrInput}
              placeholder="Paste QR link or upi://pay?pa=..."
              placeholderTextColor={colors.inputPlaceholder}
              autoCapitalize="none"
              style={[styles.lookupInput, { color: colors.inputText }]}
            />
            {qrInput.length > 0 && (
              <TouchableOpacity onPress={() => setQrInput('')}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <View style={{ marginBottom: 12 }}>
            <PrimaryButton
              label="Inspect QR Payload"
              icon="shield-checkmark-outline"
              onPress={() => handleStartQrScan(qrInput)}
              disabled={!qrInput.trim()}
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            <TouchableOpacity
              onPress={() => handlePickImage('gallery')}
              activeOpacity={0.75}
              style={[styles.tabButton, { flex: 1, justifyContent: 'center', backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="image-outline" size={16} color={colors.primary} />
              <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>QR Screenshot</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handlePickImage('camera')}
              activeOpacity={0.75}
              style={[styles.tabButton, { flex: 1, justifyContent: 'center', backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="camera-outline" size={16} color={colors.primary} />
              <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.text }]}>Capture Photo</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.infoCallout, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="information-circle-outline" size={16} color={colors.warning} style={{ marginRight: 6 }} />
            <Text style={[styles.infoCalloutText, { color: colors.textSecondary }]}>
              Suraksha AI never opens decoded URLs or initiates UPI payments automatically. Remember: scanning a QR always SENDS money.
            </Text>
          </View>
        </View>
      )}

      {/* ── VECTOR 1: MESSAGE SCANNER ── */}
      {activeVector === 'TEXT' && (
        <View style={[styles.vectorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.vectorHeader}>
            <View style={[styles.vectorIconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="chatbox-ellipses-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.vectorTitle, { color: colors.text }]}>Scan a Message</Text>
              <Text style={[styles.vectorSub, { color: colors.textSecondary }]}>
                English, Hindi, Hinglish, Gujarati, Gujlish, Bengali &amp; Tamil
              </Text>
            </View>
          </View>

          <ScanInput
            value={textInput}
            onChangeText={setTextInput}
            placeholder="Paste a suspicious message here..."
            onPaste={handlePasteText}
          />

          <View style={{ marginTop: 12, marginBottom: 14 }}>
            <PrimaryButton
              label="Analyse Message"
              icon="shield-checkmark-outline"
              onPress={() => handleStartTextScan(textInput)}
              disabled={!textInput.trim()}
            />
          </View>

          <View style={[styles.infoCallout, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="shield-outline" size={16} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={[styles.infoCalloutText, { color: colors.textSecondary }]}>
              Core scam analysis works offline on this device. You can also share a message directly from SMS or WhatsApp.
            </Text>
          </View>
        </View>
      )}

      {/* ── VECTOR 2: SUSPICIOUS LINK INSPECTOR ── */}
      {activeVector === 'LINK' && (
        <View style={[styles.vectorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.vectorHeader}>
            <View style={[styles.vectorIconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="link-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.vectorTitle, { color: colors.text }]}>Check a Link</Text>
              <Text style={[styles.vectorSub, { color: colors.textSecondary }]}>
                Shortened URLs, impersonated brands, and phishing links
              </Text>
            </View>
          </View>

          <View style={[styles.lookupInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, marginBottom: 10 }]}>
            <Ionicons name="globe-outline" size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
            <TextInput
              value={linkInput}
              onChangeText={setLinkInput}
              placeholder="Paste URL (e.g. https://example.com)"
              placeholderTextColor={colors.inputPlaceholder}
              autoCapitalize="none"
              keyboardType="url"
              style={[styles.lookupInput, { color: colors.inputText }]}
            />
            {linkInput.length > 0 ? (
              <TouchableOpacity onPress={() => setLinkInput('')}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={handlePasteLink}>
                <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.primary }]}>Paste</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={{ marginBottom: 14 }}>
            <PrimaryButton
              label="Check Link"
              icon="search-outline"
              onPress={() => handleStartLinkScan(linkInput)}
              disabled={!linkInput.trim()}
            />
          </View>

          <View style={[styles.infoCallout, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="shield-outline" size={16} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={[styles.infoCalloutText, { color: colors.textSecondary }]}>
              Links are inspected without opening them for shortened URLs, lookalike domains, and suspicious patterns.
            </Text>
          </View>
        </View>
      )}

      {/* ── VECTOR 3: SCREENSHOT & IMAGE SCANNER ── */}
      {activeVector === 'IMAGE' && (
        <View style={[styles.vectorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.vectorHeader}>
            <View style={[styles.vectorIconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="image-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.vectorTitle, { color: colors.text }]}>Scan a Screenshot</Text>
              <Text style={[styles.vectorSub, { color: colors.textSecondary }]}>
                Payment receipts, notices, or chat screenshots
              </Text>
            </View>
          </View>

          <Text style={[styles.vectorInstruction, { color: colors.textSecondary }]}>
            Select an image from your gallery or take a photo to extract and check visible text.
          </Text>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <TouchableOpacity
              onPress={() => handlePickImage('gallery')}
              activeOpacity={0.8}
              style={[styles.actionBtnPrimary, { backgroundColor: colors.primary, flex: 1 }]}
            >
              <Ionicons name="images-outline" size={16} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.actionBtnText}>Choose image</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => handlePickImage('camera')}
              activeOpacity={0.8}
              style={[styles.actionBtnPrimary, { backgroundColor: colors.navy, flex: 1 }]}
            >
              <Ionicons name="camera-outline" size={16} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.actionBtnText}>Take photo</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.infoCallout, { backgroundColor: colors.surface, borderColor: colors.border, marginTop: 14 }]}>
            <Ionicons name="scan-outline" size={16} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={[styles.infoCalloutText, { color: colors.textSecondary }]}>
              Extracts readable text using OCR and checks it for scam indicators.
            </Text>
          </View>
        </View>
      )}

      {/* ── VECTOR 4: AUDIO & VOICE CALL GUARD ── */}
      {activeVector === 'AUDIO' && (
        <View style={[styles.vectorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.vectorHeader}>
            <View style={[styles.vectorIconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="mic-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.vectorTitle, { color: colors.text }]}>Scan Audio Message</Text>
              <Text style={[styles.vectorSub, { color: colors.textSecondary }]}>
                Check recorded calls or voice notes
              </Text>
            </View>
          </View>

          {/* Live Call Guard Mic Card */}
          <View
            style={[
              styles.liveGuardBox,
              {
                backgroundColor:
                  liveGuardStatus === 'ACTIVE' || liveGuardStatus === 'ANALYZING'
                    ? colors.dangerSoft
                    : colors.surface,
                borderColor:
                  liveGuardStatus === 'ACTIVE' || liveGuardStatus === 'ANALYZING'
                    ? colors.dangerBorder
                    : colors.border,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons
                name={
                  liveGuardStatus === 'ACTIVE' || liveGuardStatus === 'ANALYZING'
                    ? 'mic'
                    : 'mic-outline'
                }
                size={22}
                color={
                  liveGuardStatus === 'ACTIVE' || liveGuardStatus === 'ANALYZING'
                    ? colors.danger
                    : colors.textSecondary
                }
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.liveGuardHeading, { color: colors.text }]}>Live Call Guard</Text>
                <Text style={[styles.liveGuardSub, { color: colors.textSecondary }]}>
                  {liveGuardStatus === 'ANALYZING'
                    ? 'Transcribing & checking latest 8s speech clip...'
                    : liveGuardStatus === 'ACTIVE'
                    ? 'Recording 8s foreground clip (speakerphone required)...'
                    : liveGuardStatus === 'STARTING'
                    ? 'Preparing microphone session...'
                    : 'Put an unknown call on speakerphone to monitor spoken cues.'}
                </Text>
              </View>
            </View>

            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 6 }]}>
              Microphone: {micPermission === true ? 'Granted' : micPermission === false ? 'Permission required' : 'Checking'} · Status: {liveGuardStatus}
              {(liveGuardStatus === 'ACTIVE' || liveGuardStatus === 'ANALYZING') ? ` · ${Math.floor(sessionSeconds / 60)}:${String(sessionSeconds % 60).padStart(2, '0')}` : ''}
              {lastAnalysisAt ? ` · Last analysed: ${lastAnalysisAt}` : ''}
            </Text>

            {liveGuardError ? (
              <View style={{ marginTop: 8, padding: 8, borderRadius: RADIUS.md, backgroundColor: colors.dangerSoft }}>
                <Text style={[TYPOGRAPHY.caption, { color: colors.danger }]}>{liveGuardError}</Text>
              </View>
            ) : null}

            {liveTranscript ? (
              <Text style={[styles.transcriptSnippet, { color: colors.text, marginTop: 8 }]} numberOfLines={3}>
                Transcript: "{liveTranscript}"
              </Text>
            ) : null}

            {liveAnalysis ? (
              <View
                style={{
                  marginTop: 8,
                  padding: 8,
                  borderRadius: RADIUS.md,
                  borderWidth: 1,
                  borderColor: liveAnalysis.isScam ? colors.dangerBorder : colors.border,
                  backgroundColor: colors.card,
                }}
              >
                <Text
                  style={[
                    TYPOGRAPHY.caption,
                    { color: liveAnalysis.isScam ? colors.danger : colors.success, fontWeight: '700' },
                  ]}
                >
                  Latest check: {liveAnalysis.riskLevel} ({liveAnalysis.riskScore}%) — {liveAnalysis.scamCategory}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]} numberOfLines={2}>
                  {liveAnalysis.immediateAction}
                </Text>
              </View>
            ) : null}

            <TouchableOpacity
              onPress={toggleLiveGuard}
              disabled={isTogglingGuard}
              activeOpacity={0.85}
              style={[
                styles.liveGuardToggleBtn,
                {
                  backgroundColor:
                    liveGuardStatus === 'ACTIVE' || liveGuardStatus === 'ANALYZING' || liveGuardStatus === 'STARTING'
                      ? colors.danger
                      : colors.primary,
                  opacity: isTogglingGuard ? 0.6 : 1,
                },
              ]}
            >
              <Ionicons
                name={
                  liveGuardStatus === 'ACTIVE' || liveGuardStatus === 'ANALYZING' || liveGuardStatus === 'STARTING'
                    ? 'stop-circle-outline'
                    : 'shield-checkmark-outline'
                }
                size={16}
                color="#ffffff"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.actionBtnText}>
                {liveGuardStatus === 'ACTIVE' || liveGuardStatus === 'ANALYZING' || liveGuardStatus === 'STARTING'
                  ? 'Stop Call Guard'
                  : 'Start Call Guard'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* AI Call Companion (User-Controlled Speakerphone Workflow) */}
          <View
            style={[
              styles.liveGuardBox,
              {
                marginTop: 12,
                backgroundColor: colors.card,
                borderColor: companionStrategy ? colors.primary : colors.border,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="sparkles-outline" size={20} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.liveGuardHeading, { color: colors.text }]}>
                  AI Call Companion
                </Text>
                <Text style={[styles.liveGuardSub, { color: colors.textSecondary }]}>
                  {companionStrategy
                    ? `Detected: ${companionStrategy.label} (${companionStrategy.riskLevel})`
                    : 'Waiting for Live Call Guard speech to suggest safe replies.'}
                </Text>
              </View>
            </View>

            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted, marginTop: 6 }]}>
              Android does not allow third-party apps to inject audio into cellular calls. Use speakerphone and tap Play to hear the suggested safe reply.
            </Text>

            {companionStrategy ? (
              <View style={{ marginTop: 8, gap: 8 }}>
                <View style={{ padding: 10, borderRadius: RADIUS.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.primary, fontWeight: '700' }]}>
                    Suggested safe response (English)
                  </Text>
                  <Text style={[TYPOGRAPHY.subText, { color: colors.text, marginTop: 2 }]}>
                    "{companionStrategy.safeResponses.en}"
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.primary, fontWeight: '700', marginTop: 8 }]}>
                    Hinglish
                  </Text>
                  <Text style={[TYPOGRAPHY.subText, { color: colors.text, marginTop: 2 }]}>
                    "{companionStrategy.safeResponses.hi}"
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => {
                      if (isSpeakingReply) {
                        Speech.stop();
                        setIsSpeakingReply(false);
                      } else {
                        setIsSpeakingReply(true);
                        Speech.speak(companionStrategy.safeResponses.en, {
                          language: 'en-IN',
                          onDone: () => setIsSpeakingReply(false),
                          onStopped: () => setIsSpeakingReply(false),
                          onError: () => setIsSpeakingReply(false),
                        });
                      }
                    }}
                    style={[styles.liveGuardToggleBtn, { flex: 1, backgroundColor: colors.primary, marginTop: 0 }]}
                  >
                    <Ionicons name={isSpeakingReply ? 'stop-outline' : 'volume-high-outline'} size={15} color="#fff" style={{ marginRight: 5 }} />
                    <Text style={styles.actionBtnText}>{isSpeakingReply ? 'Stop voice' : 'Play response'}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={async () => {
                      await Clipboard.setStringAsync(companionStrategy.safeResponses.en);
                      showAlert('Copied', 'Suggested safe response copied to clipboard.');
                    }}
                    style={[styles.liveGuardToggleBtn, { paddingHorizontal: 14, backgroundColor: colors.navy, marginTop: 0 }]}
                  >
                    <Ionicons name="copy-outline" size={15} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </View>

          {/* Audio File Selection */}
          <TouchableOpacity
            onPress={handlePickAudioFile}
            activeOpacity={0.8}
            style={[styles.actionBtnPrimary, { backgroundColor: colors.navy, marginTop: 12 }]}
          >
            <Ionicons name="folder-open-outline" size={16} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={styles.actionBtnText}>Choose audio file</Text>
          </TouchableOpacity>

          <View style={[styles.infoCallout, { backgroundColor: colors.surface, borderColor: colors.border, marginTop: 14 }]}>
            <Ionicons name="information-circle-outline" size={16} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={[styles.infoCalloutText, { color: colors.textSecondary }]}>
              Audio transcription requires an active internet connection and configured speech service.
            </Text>
          </View>
        </View>
      )}

      {/* ── VECTOR 5: PHONE & UPI REGISTRY LOOKUP ── */}
      {activeVector === 'PHONE' && (
        <View style={[styles.vectorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.vectorHeader}>
            <View style={[styles.vectorIconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="call-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.vectorTitle, { color: colors.text }]}>Check Phone Number or UPI ID</Text>
              <Text style={[styles.vectorSub, { color: colors.textSecondary }]}>
                Look up community fraud reports
              </Text>
            </View>
          </View>

          <View style={[styles.lookupInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <Ionicons name="search-outline" size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
            <TextInput
              value={phoneInput}
              onChangeText={setPhoneInput}
              placeholder="+91 98765 43210 or name@bank"
              placeholderTextColor={colors.inputPlaceholder}
              style={[styles.lookupInput, { color: colors.inputText }]}
            />
            {phoneInput.length > 0 && (
              <TouchableOpacity onPress={() => setPhoneInput('')}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <View style={{ marginTop: 12 }}>
            <PrimaryButton
              label={phoneIsLoading ? 'Checking...' : 'Check Number or UPI ID'}
              icon="search-outline"
              onPress={() => handleStartPhoneLookup()}
              loading={phoneIsLoading}
              disabled={!phoneInput.trim() || phoneIsLoading}
            />
          </View>

          {lookupError && (
            <View style={[styles.phoneResultBox, { backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder }]}>
              <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.dangerText }]}>{lookupError}</Text>
            </View>
          )}

          {phoneReport && !phoneIsLoading && (
            <View
              style={[
                styles.phoneResultBox,
                {
                  backgroundColor: phoneReport.noReports
                    ? colors.surface
                    : phoneReport.isSpam
                    ? colors.dangerSoft
                    : colors.warningSoft,
                  borderColor: phoneReport.noReports
                    ? colors.border
                    : phoneReport.isSpam
                    ? colors.dangerBorder
                    : colors.warningBorder,
                },
              ]}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>
                  {phoneReport.isUpi ? `UPI: ${phoneReport.number}` : phoneReport.number}
                </Text>
                <View
                  style={[
                    styles.riskBadge,
                    {
                      backgroundColor: phoneReport.noReports
                        ? colors.textMuted
                        : phoneReport.isSpam
                        ? colors.danger
                        : colors.warning,
                    },
                  ]}
                >
                  <Text style={styles.riskBadgeText}>
                    {phoneReport.noReports
                      ? 'No reports found'
                      : `Risk ${phoneReport.riskScore || 50}%`}
                  </Text>
                </View>
              </View>

              <Text style={[TYPOGRAPHY.subText, { color: colors.textSecondary, marginTop: 6 }]}>
                {phoneReport.noReports
                  ? 'No community fraud reports found. An absence of reports does not guarantee this identifier is safe.'
                  : `Reported ${phoneReport.flagCount || 1} time(s)${phoneReport.category ? ` for "${phoneReport.category}"` : ''}.`}
              </Text>

              <TouchableOpacity
                onPress={() => setShowReportForm((v) => !v)}
                style={{ marginTop: 10 }}
              >
                <Text style={[TYPOGRAPHY.subTextMedium, { color: colors.danger }]}>
                  {showReportForm ? 'Hide report form' : 'Report this number or UPI ID'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {showReportForm && (
            <View style={[styles.phoneResultBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[TYPOGRAPHY.cardTitle, { color: colors.text }]}>
                Submit fraud report ({phoneInput.includes('@') ? 'UPI ID' : 'Phone Number'})
              </Text>
              <TextInput
                value={reportCategory}
                onChangeText={setReportCategory}
                placeholder="Scam category (e.g. KYC Fraud, Digital Arrest)"
                placeholderTextColor={colors.inputPlaceholder}
                style={[styles.lookupInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.inputText, marginTop: 8, fontSize: 13 }]}
              />
              <TextInput
                value={reportDescription}
                onChangeText={setReportDescription}
                placeholder="Briefly describe what happened..."
                placeholderTextColor={colors.inputPlaceholder}
                style={[styles.lookupInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.inputText, marginTop: 8, fontSize: 13 }]}
              />
              <View style={{ marginTop: 10 }}>
                <PrimaryButton
                  label={reportSubmitting ? 'Submitting...' : 'Submit Report'}
                  variant="danger"
                  loading={reportSubmitting}
                  disabled={reportSubmitting}
                  onPress={handleSubmitIdentifierReport}
                />
              </View>
            </View>
          )}
        </View>
      )}

      {/* Privacy Notice */}
      <View style={styles.privacyRow}>
        <Ionicons name="lock-closed-outline" size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
        <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
          Message checks run on-device first. Cloud features require internet.
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.xs,
    paddingBottom: 90,
  },
  topHeader: {
    marginBottom: SPACING.md,
  },
  permissionBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  tabsScroll: {
    marginBottom: SPACING.md,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  vectorCard: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    marginBottom: SPACING.md,
  },
  vectorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  vectorIconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vectorTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  vectorSub: {
    fontSize: 11,
    marginTop: 2,
  },
  vectorInstruction: {
    fontSize: 13,
    lineHeight: 18,
  },
  stepList: {
    gap: 10,
    marginBottom: 14,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  stepText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  infoCallout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  infoCalloutText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
  },
  actionBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: RADIUS.lg,
  },
  actionBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  liveGuardBox: {
    borderRadius: RADIUS.lg,
    padding: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  liveGuardHeading: {
    fontSize: 13,
    fontWeight: '800',
  },
  liveGuardSub: {
    fontSize: 11,
    marginTop: 2,
  },
  transcriptSnippet: {
    fontSize: 11,
    fontStyle: 'italic',
    marginTop: 6,
  },
  liveGuardToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    marginTop: 10,
  },
  lookupInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  lookupInput: {
    flex: 1,
    fontSize: 13,
  },
  pasteInput: {
    borderWidth: 1,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    minHeight: 96,
    textAlignVertical: 'top',
    marginBottom: 10,
  },
  phoneResultBox: {
    marginTop: 12,
    borderRadius: RADIUS.lg,
    padding: 12,
    borderWidth: 1,
  },
  phoneNumText: {
    fontSize: 14,
    fontWeight: '800',
  },
  riskBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  riskBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xs,
  },
  privacyNoticeText: {
    fontSize: 11,
  },
  scanningContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  scanningPulseRing: {
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    marginBottom: 20,
  },
  scanningCenterCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanningTitleText: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  scanningStepText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 20,
  },
  progressBarTrack: {
    width: '80%',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressPercentText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
