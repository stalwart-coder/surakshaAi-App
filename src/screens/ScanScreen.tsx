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
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { ScanType, AnalysisResult } from '../types/security';
import {
  SharedIncomingContent,
  isNotificationAccessGranted,
  openNotificationAccessSettings,
} from '../services/native/notificationListenerModule';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { RADIUS, SPACING } from '../theme/tokens';
import {
  submitTextScan,
  submitLinkScan,
  submitImageScan,
  submitAudioScan,
  lookupPhone,
} from '../services/api/apiClient';
import {
  startCallGuard,
  stopCallGuard,
  isCallGuardActive,
  CallGuardStatus,
} from '../services/audio/callGuardService';

interface ScanScreenProps {
  initialType?: ScanType;
  sharedContent?: SharedIncomingContent | null;
  onScanComplete: (result: AnalysisResult) => void;
}

export const ScanScreen: React.FC<ScanScreenProps> = ({
  initialType = 'TEXT',
  sharedContent,
  onScanComplete,
}) => {
  const { incrementScanStats } = useSecurity();
  const { colors, isDark } = useTheme();

  const [activeVector, setActiveVector] = useState<'TEXT' | 'LINK' | 'IMAGE' | 'AUDIO' | 'PHONE'>(
    initialType === 'SCREENSHOT' ? 'IMAGE' : initialType === 'CALL_GUARD' ? 'AUDIO' : initialType === 'PHONE' ? 'PHONE' : initialType === 'LINK' ? 'LINK' : 'TEXT'
  );
  const [isScanning, setIsScanning] = useState(false);
  const [currentStepMessage, setCurrentStepMessage] = useState('Initializing AI heuristics...');
  const [progressPercent, setProgressPercent] = useState(0);
  const [hasNotificationAccess, setHasNotificationAccess] = useState<boolean | null>(null);

  // Phone / UPI Lookup State
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneIsLoading, setPhoneIsLoading] = useState(false);
  const [phoneReport, setPhoneReport] = useState<{
    number: string;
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
    } catch {
      setIsScanning(false);
      Alert.alert(
        'Scan Unavailable',
        'Could not complete analysis. Please verify network connectivity.'
      );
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
    } catch {
      setIsScanning(false);
      Alert.alert('Scan Unavailable', 'Could not complete link inspection.');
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
      if (msg.includes('empty') || msg.includes('no text')) {
        Alert.alert(
          'No Text Found',
          "We couldn't find readable text in this image. Try a clearer screenshot."
        );
      } else {
        Alert.alert(
          'Image Analysis Failed',
          'Could not process this image. Please check your network connection.'
        );
      }
    }
  };

  // Pick real audio file
  const handlePickAudioFile = async () => {
    try {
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
      Alert.alert('Could not open file picker', 'Please try again.');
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
      Alert.alert(
        'Audio Analysis Failed',
        e?.message || 'Could not process this audio file. Please check connection and try again.'
      );
    }
  };

  // Handle Phone & UPI Lookup
  const handleStartPhoneLookup = async (targetNum = phoneInput) => {
    if (!targetNum.trim()) return;
    setPhoneIsLoading(true);
    setPhoneReport(null);
    try {
      const data = await lookupPhone(targetNum.trim());
      if (data && data.found) {
        setPhoneReport({
          number: targetNum.trim(),
          riskScore: data.riskScore,
          flagCount: data.reportCount,
          carrier: data.carrier || null,
          state: data.region || null,
          category: data.category || null,
          isSpam: data.riskScore >= 50,
          noReports: false,
        });
      } else {
        setPhoneReport({
          number: targetNum.trim(),
          riskScore: null,
          flagCount: 0,
          carrier: null,
          state: null,
          category: null,
          isSpam: false,
          noReports: true,
        });
      }
    } catch {
      setPhoneReport({
        number: targetNum.trim(),
        riskScore: null,
        flagCount: 0,
        carrier: null,
        state: null,
        category: null,
        isSpam: false,
        noReports: true,
      });
    } finally {
      setPhoneIsLoading(false);
    }
  };

  // Toggle Live Microphone Guard
  const toggleLiveGuard = async () => {
    if (isCallGuardActive()) {
      await stopCallGuard();
      setLiveGuardStatus('STOPPED');
    } else {
      const started = await startCallGuard({
        onStatusChange: (status) => setLiveGuardStatus(status),
        onTranscript: (t) => setLiveTranscript(t),
        onThreatDetected: (_alert, res) => {
          onScanComplete(res);
        },
        onError: (err) => {
          Alert.alert('Call Guard', err);
          setLiveGuardStatus('ERROR');
        },
      });
      if (started) setLiveGuardStatus('ACTIVE');
    }
  };

  // Scanning State Screen Overlay
  if (isScanning) {
    return (
      <View style={[styles.scanningContainer, { backgroundColor: colors.background }]}>
        <View style={styles.scanningPulseRing}>
          <View style={[styles.scanningCenterCircle, { backgroundColor: colors.primaryMuted }]}>
            <ActivityIndicator size="large" color={colors.primaryLight} />
          </View>
        </View>

        <Text style={[styles.scanningTitleText, { color: colors.text }]}>
          Suraksha AI
        </Text>
        <Text style={[styles.scanningStepText, { color: colors.primaryLight }]}>
          {currentStepMessage}
        </Text>

        <View style={[styles.progressBarTrack, { backgroundColor: colors.surface }]}>
          <View style={[styles.progressBarFill, { width: `${progressPercent}%`, backgroundColor: colors.primary }]} />
        </View>
        <Text style={[styles.progressPercentText, { color: colors.textMuted }]}>
          {progressPercent}% forensic heuristics
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      {/* ── 1. Header ── */}
      <View style={styles.topHeader}>
        <View style={styles.headerIconRow}>
          <View style={[styles.headerIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
            <Ionicons name="shield-checkmark" size={24} color={colors.primaryLight} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.pageTitle, { color: colors.text }]}>Share to Suraksha AI</Text>
            <Text style={[styles.pageSubtitle, { color: colors.textSecondary }]}>
              Automatic Background &amp; Instant Share Scam Protection
            </Text>
          </View>
        </View>
      </View>

      {/* ── 2. Automatic Background Protection Banner ── */}
      <View
        style={[
          styles.autoProtectionCard,
          {
            backgroundColor: isDark ? '#0b1326' : '#f0fdf4',
            borderColor: hasNotificationAccess ? '#22c55e' : '#f59e0b',
          },
        ]}
      >
        <View style={styles.autoCardTop}>
          <View
            style={[
              styles.autoStatusDot,
              { backgroundColor: hasNotificationAccess ? '#22c55e' : '#f59e0b' },
            ]}
          />
          <Text
            style={[
              styles.autoCardTitle,
              { color: hasNotificationAccess ? '#166534' : '#9a3412' },
            ]}
          >
            {hasNotificationAccess ? 'AUTOMATIC BACKGROUND PROTECTION ACTIVE' : 'NOTIFICATION ACCESS REQUIRED'}
          </Text>
        </View>

        <Text style={[styles.autoCardDesc, { color: isDark ? '#cbd5e1' : '#334155' }]}>
          Suraksha AI monitors supported notifications in the background when Notification Access is enabled.
        </Text>

        <View style={styles.supportedAppsRow}>
          <View style={[styles.appBadge, { backgroundColor: 'rgba(37, 211, 102, 0.15)' }]}>
            <Ionicons name="logo-whatsapp" size={13} color="#25D366" />
            <Text style={[styles.appBadgeText, { color: isDark ? '#86efac' : '#166534' }]}>WhatsApp</Text>
          </View>
          <View style={[styles.appBadge, { backgroundColor: 'rgba(44, 165, 224, 0.15)' }]}>
            <Ionicons name="paper-plane" size={13} color="#2CA5E0" />
            <Text style={[styles.appBadgeText, { color: isDark ? '#7dd3fc' : '#0369a1' }]}>Telegram</Text>
          </View>
          <View style={[styles.appBadge, { backgroundColor: 'rgba(99, 102, 241, 0.15)' }]}>
            <Ionicons name="mail" size={13} color="#6366f1" />
            <Text style={[styles.appBadgeText, { color: isDark ? '#c7d2fe' : '#4338ca' }]}>SMS Inbox</Text>
          </View>
        </View>

        {!hasNotificationAccess && (
          <TouchableOpacity
            onPress={() => openNotificationAccessSettings()}
            activeOpacity={0.8}
            style={[styles.enableAccessBtn, { backgroundColor: '#f59e0b' }]}
          >
            <Ionicons name="settings-outline" size={15} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={styles.enableAccessBtnText}>Enable Notification Access in Settings</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* ── 3. Share-to-App Hero Directive ── */}
      <View
        style={[
          styles.shareHeroCard,
          {
            backgroundColor: isDark ? '#1e1b4b' : '#eff6ff',
            borderColor: isDark ? '#4338ca' : '#bfdbfe',
          },
        ]}
      >
        <View style={styles.shareHeroHeader}>
          <View style={[styles.shareHeroIconBox, { backgroundColor: 'rgba(99, 102, 241, 0.2)' }]}>
            <Ionicons name="share-social" size={22} color="#6366f1" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.shareHeroHeading, { color: isDark ? '#e0e7ff' : '#1e3a8a' }]}>
              Share something with Suraksha AI
            </Text>
            <Text style={[styles.shareHeroSub, { color: isDark ? '#a5b4fc' : '#3b82f6' }]}>
              Open the message, audio, image or link in the other app and tap Share → Suraksha AI.
            </Text>
          </View>
        </View>

        <View style={[styles.shareDivider, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)' }]} />

        <View style={styles.shareHighlightsGrid}>
          <View style={styles.highlightItem}>
            <Ionicons name="chatbubble-ellipses" size={15} color="#10b981" />
            <Text style={[styles.highlightText, { color: colors.text }]}>Message</Text>
          </View>
          <View style={styles.highlightItem}>
            <Ionicons name="link" size={15} color="#38bdf8" />
            <Text style={[styles.highlightText, { color: colors.text }]}>Link</Text>
          </View>
          <View style={styles.highlightItem}>
            <Ionicons name="image" size={15} color="#a855f7" />
            <Text style={[styles.highlightText, { color: colors.text }]}>Image</Text>
          </View>
          <View style={styles.highlightItem}>
            <Ionicons name="mic" size={15} color="#ef4444" />
            <Text style={[styles.highlightText, { color: colors.text }]}>Audio</Text>
          </View>
        </View>
      </View>

      {/* ── 4. Supported Threat Vectors Interactive Guide Tabs ── */}
      <View style={[styles.tabsContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => setActiveVector('TEXT')}
          style={[styles.tabButton, activeVector === 'TEXT' && [styles.activeTab, { backgroundColor: colors.card }]]}
        >
          <Ionicons
            name="chatbubble-ellipses"
            size={14}
            color={activeVector === 'TEXT' ? colors.primaryLight : colors.textMuted}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeVector === 'TEXT' ? colors.primaryLight : colors.textMuted },
            ]}
          >
            Message
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveVector('LINK')}
          style={[styles.tabButton, activeVector === 'LINK' && [styles.activeTab, { backgroundColor: colors.card }]]}
        >
          <Ionicons
            name="link"
            size={14}
            color={activeVector === 'LINK' ? '#f97316' : colors.textMuted}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeVector === 'LINK' ? '#f97316' : colors.textMuted },
            ]}
          >
            Link
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveVector('IMAGE')}
          style={[styles.tabButton, activeVector === 'IMAGE' && [styles.activeTab, { backgroundColor: colors.card }]]}
        >
          <Ionicons
            name="image"
            size={14}
            color={activeVector === 'IMAGE' ? colors.accentPurple : colors.textMuted}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeVector === 'IMAGE' ? colors.accentPurple : colors.textMuted },
            ]}
          >
            Image
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveVector('AUDIO')}
          style={[styles.tabButton, activeVector === 'AUDIO' && [styles.activeTab, { backgroundColor: colors.card }]]}
        >
          <Ionicons
            name="mic"
            size={14}
            color={activeVector === 'AUDIO' ? colors.danger : colors.textMuted}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeVector === 'AUDIO' ? colors.danger : colors.textMuted },
            ]}
          >
            Audio
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveVector('PHONE')}
          style={[styles.tabButton, activeVector === 'PHONE' && [styles.activeTab, { backgroundColor: colors.card }]]}
        >
          <Ionicons
            name="search"
            size={14}
            color={activeVector === 'PHONE' ? colors.accentBlue : colors.textMuted}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeVector === 'PHONE' ? colors.accentBlue : colors.textMuted },
            ]}
          >
            Lookup
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── VECTOR 1: MESSAGE SHARING GUIDE ── */}
      {activeVector === 'TEXT' && (
        <View style={[styles.vectorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.vectorHeader}>
            <View style={[styles.vectorIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
              <Ionicons name="chatbox-ellipses" size={20} color={colors.primaryLight} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.vectorTitle, { color: colors.text }]}>How to Scan Messages</Text>
              <Text style={[styles.vectorSub, { color: colors.textSecondary }]}>
                WhatsApp, Telegram, SMS &amp; Messaging Apps
              </Text>
            </View>
          </View>

          <View style={styles.stepList}>
            <View style={styles.stepRow}>
              <View style={[styles.stepNum, { backgroundColor: colors.primary }]}>
                <Text style={styles.stepNumText}>1</Text>
              </View>
              <Text style={[styles.stepText, { color: colors.text }]}>
                In WhatsApp, Telegram, or SMS, <Text style={{ fontWeight: '800' }}>long-press</Text> the suspicious message.
              </Text>
            </View>

            <View style={styles.stepRow}>
              <View style={[styles.stepNum, { backgroundColor: colors.primary }]}>
                <Text style={styles.stepNumText}>2</Text>
              </View>
              <Text style={[styles.stepText, { color: colors.text }]}>
                Tap the <Text style={{ fontWeight: '800' }}>Share</Text> (or Forward) icon in the top toolbar.
              </Text>
            </View>

            <View style={styles.stepRow}>
              <View style={[styles.stepNum, { backgroundColor: colors.primary }]}>
                <Text style={styles.stepNumText}>3</Text>
              </View>
              <Text style={[styles.stepText, { color: colors.text }]}>
                Choose <Text style={{ fontWeight: '800', color: colors.primaryLight }}>Suraksha AI</Text> from the Android share sheet.
              </Text>
            </View>
          </View>

          <View style={[styles.infoCallout, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="flash-outline" size={16} color={colors.primaryLight} style={{ marginRight: 6 }} />
            <Text style={[styles.infoCalloutText, { color: colors.textSecondary }]}>
              Suraksha AI immediately processes Hinglish threat cues, fake KYC blocks, and psychological extortion triggers with zero manual copy-pasting.
            </Text>
          </View>
        </View>
      )}

      {/* ── VECTOR 2: LINK SHARING GUIDE ── */}
      {activeVector === 'LINK' && (
        <View style={[styles.vectorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.vectorHeader}>
            <View style={[styles.vectorIconBox, { backgroundColor: 'rgba(249, 115, 22, 0.15)' }]}>
              <Ionicons name="link" size={20} color="#f97316" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.vectorTitle, { color: colors.text }]}>How to Check Suspicious Links</Text>
              <Text style={[styles.vectorSub, { color: colors.textSecondary }]}>
                Phishing URLs, Malicious APK Downloads &amp; Fake Gateways
              </Text>
            </View>
          </View>

          <View style={styles.stepList}>
            <View style={styles.stepRow}>
              <View style={[styles.stepNum, { backgroundColor: '#f97316' }]}>
                <Text style={styles.stepNumText}>1</Text>
              </View>
              <Text style={[styles.stepText, { color: colors.text }]}>
                <Text style={{ fontWeight: '800' }}>Long-press</Text> any link in your chat, or tap <Text style={{ fontWeight: '800' }}>Share</Text> in your web browser.
              </Text>
            </View>

            <View style={styles.stepRow}>
              <View style={[styles.stepNum, { backgroundColor: '#f97316' }]}>
                <Text style={styles.stepNumText}>2</Text>
              </View>
              <Text style={[styles.stepText, { color: colors.text }]}>
                Select <Text style={{ fontWeight: '800', color: '#f97316' }}>Suraksha AI</Text> from the share options.
              </Text>
            </View>

            <View style={styles.stepRow}>
              <View style={[styles.stepNum, { backgroundColor: '#f97316' }]}>
                <Text style={styles.stepNumText}>3</Text>
              </View>
              <Text style={[styles.stepText, { color: colors.text }]}>
                The link is inspected for Punycode traps, brand spoofing, and malicious redirection without opening it in your browser.
              </Text>
            </View>
          </View>

          <View style={[styles.infoCallout, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="shield-outline" size={16} color="#f97316" style={{ marginRight: 6 }} />
            <Text style={[styles.infoCalloutText, { color: colors.textSecondary }]}>
              Never open suspicious banking or reward links directly in your browser. Always share them to Suraksha AI first.
            </Text>
          </View>
        </View>
      )}

      {/* ── VECTOR 3: SCREENSHOT & IMAGE SCANNER ── */}
      {activeVector === 'IMAGE' && (
        <View style={[styles.vectorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.vectorHeader}>
            <View style={[styles.vectorIconBox, { backgroundColor: 'rgba(168, 85, 247, 0.15)' }]}>
              <Ionicons name="image" size={20} color={colors.accentPurple} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.vectorTitle, { color: colors.text }]}>Screenshot &amp; Image Scanner</Text>
              <Text style={[styles.vectorSub, { color: colors.textSecondary }]}>
                Payment Slips, Fake Police Notices &amp; Chat Screenshots
              </Text>
            </View>
          </View>

          <Text style={[styles.vectorInstruction, { color: colors.textSecondary }]}>
            Share an image directly from your Gallery / WhatsApp, or choose an option below:
          </Text>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <TouchableOpacity
              onPress={() => handlePickImage('gallery')}
              activeOpacity={0.8}
              style={[styles.actionBtnPrimary, { backgroundColor: colors.accentPurple, flex: 1 }]}
            >
              <Ionicons name="images-outline" size={16} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.actionBtnText}>Pick from Gallery</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => handlePickImage('camera')}
              activeOpacity={0.8}
              style={[styles.actionBtnPrimary, { backgroundColor: colors.accentBlue, flex: 1 }]}
            >
              <Ionicons name="camera-outline" size={16} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.actionBtnText}>Take Photo</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.infoCallout, { backgroundColor: colors.surface, borderColor: colors.border, marginTop: 14 }]}>
            <Ionicons name="scan-outline" size={16} color={colors.accentPurple} style={{ marginRight: 6 }} />
            <Text style={[styles.infoCalloutText, { color: colors.textSecondary }]}>
              Multilingual OCR extracts visible text and cross-references against Indian law enforcement forgery signatures.
            </Text>
          </View>
        </View>
      )}

      {/* ── VECTOR 4: AUDIO & VOICE CALL GUARD ── */}
      {activeVector === 'AUDIO' && (
        <View style={[styles.vectorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.vectorHeader}>
            <View style={[styles.vectorIconBox, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
              <Ionicons name="mic" size={20} color={colors.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.vectorTitle, { color: colors.text }]}>Audio Note &amp; Call Guard</Text>
              <Text style={[styles.vectorSub, { color: colors.textSecondary }]}>
                Digital Arrest Threats &amp; Voice Extortion NLP
              </Text>
            </View>
          </View>

          {/* Live Call Guard Mic Card */}
          <View
            style={[
              styles.liveGuardBox,
              {
                backgroundColor: liveGuardStatus === 'ACTIVE' ? 'rgba(239, 68, 68, 0.12)' : colors.surface,
                borderColor: liveGuardStatus === 'ACTIVE' ? colors.danger : colors.border,
              },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons
                name={liveGuardStatus === 'ACTIVE' ? 'mic' : 'mic-outline'}
                size={24}
                color={liveGuardStatus === 'ACTIVE' ? colors.danger : colors.textMuted}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.liveGuardHeading, { color: colors.text }]}>Live Microphone Guard</Text>
                <Text style={[styles.liveGuardSub, { color: colors.textSecondary }]}>
                  {liveGuardStatus === 'ACTIVE' ? 'Listening for extortion cues in chunks...' : 'Put unknown calls on speaker and activate guard.'}
                </Text>
              </View>
            </View>

            {liveTranscript ? (
              <Text style={[styles.transcriptSnippet, { color: colors.textMuted }]} numberOfLines={2}>
                "{liveTranscript}"
              </Text>
            ) : null}

            <TouchableOpacity
              onPress={toggleLiveGuard}
              activeOpacity={0.85}
              style={[
                styles.liveGuardToggleBtn,
                { backgroundColor: liveGuardStatus === 'ACTIVE' ? colors.danger : colors.primary },
              ]}
            >
              <Ionicons
                name={liveGuardStatus === 'ACTIVE' ? 'stop-circle' : 'shield-checkmark'}
                size={16}
                color="#ffffff"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.actionBtnText}>
                {liveGuardStatus === 'ACTIVE' ? 'Stop Call Guard' : 'Start Live Call Guard'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Audio File Selection */}
          <TouchableOpacity
            onPress={handlePickAudioFile}
            activeOpacity={0.8}
            style={[styles.actionBtnPrimary, { backgroundColor: colors.danger, marginTop: 12 }]}
          >
            <Ionicons name="folder-open-outline" size={16} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={styles.actionBtnText}>Pick Audio Recording File</Text>
          </TouchableOpacity>

          <View style={[styles.infoCallout, { backgroundColor: colors.surface, borderColor: colors.border, marginTop: 14 }]}>
            <Ionicons name="share-social-outline" size={16} color={colors.danger} style={{ marginRight: 6 }} />
            <Text style={[styles.infoCalloutText, { color: colors.textSecondary }]}>
              Tip: In WhatsApp or Telegram, long-press any voice note → Share → Suraksha AI for instant speech-to-text analysis.
            </Text>
          </View>
        </View>
      )}

      {/* ── VECTOR 5: PHONE & UPI REGISTRY LOOKUP ── */}
      {activeVector === 'PHONE' && (
        <View style={[styles.vectorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.vectorHeader}>
            <View style={[styles.vectorIconBox, { backgroundColor: 'rgba(59, 130, 246, 0.15)' }]}>
              <Ionicons name="search" size={20} color={colors.accentBlue} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.vectorTitle, { color: colors.text }]}>Phone &amp; UPI Intelligence</Text>
              <Text style={[styles.vectorSub, { color: colors.textSecondary }]}>
                Search National Cybercrime Fraud Database
              </Text>
            </View>
          </View>

          <View style={[styles.lookupInputWrap, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <Ionicons name="call" size={16} color={colors.accentBlue} style={{ marginRight: 8 }} />
            <TextInput
              value={phoneInput}
              onChangeText={setPhoneInput}
              placeholder="+91 98765 43210 or user@okhdfcbank"
              placeholderTextColor={colors.inputPlaceholder}
              style={[styles.lookupInput, { color: colors.inputText }]}
            />
            {phoneInput.length > 0 && (
              <TouchableOpacity onPress={() => setPhoneInput('')}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            onPress={() => handleStartPhoneLookup()}
            disabled={!phoneInput.trim() || phoneIsLoading}
            activeOpacity={0.8}
            style={[
              styles.actionBtnPrimary,
              {
                backgroundColor: phoneInput.trim() ? colors.accentBlue : colors.borderStrong,
                opacity: phoneInput.trim() ? 1 : 0.6,
                marginTop: 10,
              },
            ]}
          >
            <Ionicons name="search" size={16} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={styles.actionBtnText}>
              {phoneIsLoading ? 'Searching Database...' : 'Search Intelligence Registry'}
            </Text>
          </TouchableOpacity>

          {phoneReport && !phoneIsLoading && (
            <View
              style={[
                styles.phoneResultBox,
                {
                  backgroundColor: phoneReport.noReports
                    ? colors.surface
                    : phoneReport.isSpam
                    ? colors.dangerSurface
                    : colors.successSurface,
                  borderColor: phoneReport.noReports
                    ? colors.border
                    : phoneReport.isSpam
                    ? colors.danger
                    : colors.success,
                },
              ]}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[styles.phoneNumText, { color: colors.text }]}>{phoneReport.number}</Text>
                <View
                  style={[
                    styles.riskBadge,
                    {
                      backgroundColor: phoneReport.noReports
                        ? colors.borderStrong
                        : phoneReport.isSpam
                        ? colors.danger
                        : colors.success,
                    },
                  ]}
                >
                  <Text style={styles.riskBadgeText}>
                    {phoneReport.noReports ? 'NO REPORTS' : phoneReport.isSpam ? 'REPORTED' : 'SAFE'}
                  </Text>
                </View>
              </View>

              <Text style={[{ color: colors.textSecondary, fontSize: 12, marginTop: 6 }]}>
                {phoneReport.noReports
                  ? 'No reports found for this identifier in the scam registry.'
                  : `Flagged ${phoneReport.flagCount || 1} times for fraudulent activity.`}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* ── 5. Privacy Assurance ── */}
      <View style={styles.privacyRow}>
        <Ionicons name="shield-checkmark" size={14} color={colors.primaryLight} style={{ marginRight: 4 }} />
        <Text style={[styles.privacyNoticeText, { color: colors.textMuted }]}>
          Zero Data Logging: Queries are analyzed in-memory with privacy-preserving NLP.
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
    marginBottom: SPACING.sm,
  },
  headerIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconBox: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  pageSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  autoProtectionCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1.5,
    marginBottom: SPACING.md,
  },
  autoCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  autoStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  autoCardTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  autoCardDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  supportedAppsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  appBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  appBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  enableAccessBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: RADIUS.lg,
    marginTop: 12,
  },
  enableAccessBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  shareHeroCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1.5,
    marginBottom: SPACING.md,
  },
  shareHeroHeader: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  shareHeroIconBox: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareHeroHeading: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  shareHeroSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  shareDivider: {
    height: 1,
    marginVertical: 12,
  },
  shareHighlightsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  highlightItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  highlightText: {
    fontSize: 12,
    fontWeight: '700',
  },
  tabsContainer: {
    flexDirection: 'row',
    borderRadius: RADIUS.lg,
    padding: 4,
    borderWidth: 1,
    marginBottom: SPACING.md,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
  },
  activeTab: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '700',
  },
  vectorCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1.5,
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
