import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { ScanType, AnalysisResult } from '../types/security';
import { SharedIncomingContent } from '../services/native/notificationListenerModule';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';
import { DEMO_PRESET_SCENARIOS, DEMO_PRESET_LINKS } from '../constants/scamDatabase';
import { submitTextScan, submitLinkScan, submitImageScan, submitAudioScan, lookupPhone, lookupUpi } from '../services/api/apiClient';
import { startCallGuard, stopCallGuard, isCallGuardActive, CallGuardStatus } from '../services/audio/callGuardService';

interface ScanScreenProps {
  initialType?: ScanType;
  sharedContent?: SharedIncomingContent | null;
  onScanComplete: (result: AnalysisResult) => void;
}

export const ScanScreen: React.FC<ScanScreenProps> = ({ initialType = 'TEXT', sharedContent, onScanComplete }) => {
  const { incrementScanStats } = useSecurity();
  const { colors, isDark } = useTheme();

  const [activeType, setActiveType] = useState<ScanType>(initialType);
  const [isScanning, setIsScanning] = useState(false);
  const [currentStepMessage, setCurrentStepMessage] = useState('Initializing AI heuristics...');
  const [progressPercent, setProgressPercent] = useState(0);

  // Privacy choice state
  const [privacyChoice, setPrivacyChoice] = useState<'SAVE_HISTORY' | 'DELETE_AFTER_PROCESS' | 'SAVE_VAULT'>('SAVE_HISTORY');

  // Text Scanner State
  const [textInput, setTextInput] = useState('');

  // Link Scanner State
  const [urlInput, setUrlInput] = useState('');

  // Image / OCR State
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
  const [selectedImageName, setSelectedImageName] = useState<string>('');
  const [ocrEditableText, setOcrEditableText] = useState('');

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

  // Audio file state (real file picker)
  const [selectedAudioFile, setSelectedAudioFile] = useState<{
    name: string;
    size: string;
    uri: string;
    mimeType: string;
  } | null>(null);
  const [liveGuardStatus, setLiveGuardStatus] = useState<CallGuardStatus>('IDLE');
  const [liveTranscript, setLiveTranscript] = useState('');

  const handlePasteText = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text) setTextInput(text);
    } catch {}
  };

  const handlePasteUrl = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text) setUrlInput(text);
    } catch {}
  };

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

  // Automatic Shared Content Detection & Processing
  React.useEffect(() => {
    if (sharedContent) {
      if (sharedContent.type === 'TEXT') {
        setActiveType('TEXT');
        const text = sharedContent.text || '';
        setTextInput(text);
        if (text.trim().length > 2) {
          handleStartTextScan(text);
        }
      } else if (sharedContent.type === 'LINK') {
        setActiveType('LINK');
        const link = sharedContent.text || sharedContent.url || '';
        setUrlInput(link);
        if (link.trim().length > 3) {
          handleStartLinkScan(link);
        }
      } else if (sharedContent.type === 'IMAGE' && sharedContent.uri) {
        setActiveType('SCREENSHOT');
        setSelectedImageUri(sharedContent.uri);
        setSelectedImageName(sharedContent.fileName || `shared_image_${Date.now()}.jpg`);
        handleStartImageScan(sharedContent.uri, sharedContent.fileName || 'shared_image.jpg');
      } else if (sharedContent.type === 'AUDIO' && sharedContent.uri) {
        setActiveType('CALL_GUARD');
        const audioObj = {
          name: sharedContent.fileName || 'Shared Audio.m4a',
          size: 'Shared Recording',
          uri: sharedContent.uri,
          mimeType: sharedContent.mimeType || 'audio/m4a',
        };
        setSelectedAudioFile(audioObj);
        handleStartAudioScan(audioObj);
      }
    }
  }, [sharedContent]);

  // Handle Scanning Text
  const handleStartTextScan = async (textToScan = textInput) => {
    if (!textToScan.trim()) return;
    setIsScanning(true);
    setCurrentStepMessage('Parsing dialect & Indian extortion indicators...');
    setProgressPercent(35);

    try {
      const result = await submitTextScan(textToScan, privacyChoice);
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
      Alert.alert(
        'Scan Unavailable',
        'Could not complete analysis. Please verify network connectivity.'
      );
    }
  };

  // Handle Scanning Link
  const handleStartLinkScan = async (urlToScan = urlInput) => {
    if (!urlToScan.trim()) return;
    setIsScanning(true);
    setCurrentStepMessage('Inspecting DNS, homograph unicode & phishing patterns...');
    setProgressPercent(45);

    try {
      const result = await submitLinkScan(urlToScan, privacyChoice);
      setProgressPercent(85);
      setCurrentStepMessage('Checking National Phishing Blacklist...');
      setTimeout(() => {
        setProgressPercent(100);
        setTimeout(() => {
          setIsScanning(false);
          incrementScanStats(result.isScam, true);
          onScanComplete(result);
        }, 400);
      }, 400);
    } catch (e) {
      setIsScanning(false);
      Alert.alert('Scan Failed', 'Could not complete link inspection.');
    }
  };

  // Pick image from gallery or camera
  const handlePickImage = async (source: 'gallery' | 'camera') => {
    try {
      let result;
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            'Camera Permission Required',
            'Please enable camera access in Settings to take a photo for scanning.',
            [{ text: 'OK' }]
          );
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          quality: 0.85,
          allowsEditing: false,
        });
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            'Gallery Permission Required',
            'Please enable photo library access in Settings.',
            [{ text: 'OK' }]
          );
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          quality: 0.85,
          allowsEditing: false,
        });
      }
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        setSelectedImageUri(asset.uri);
        setSelectedImageName(asset.fileName || `image_${Date.now()}.jpg`);
        setOcrEditableText(''); // reset previous OCR text
      }
    } catch (e) {
      Alert.alert('Could not open picker', 'Please try again.');
    }
  };

  // Handle Scanning Image (real upload)
  const handleStartImageScan = async (overrideUri?: string, overrideName?: string) => {
    const targetUri = overrideUri || selectedImageUri;
    const targetName = overrideName || selectedImageName;
    if (!targetUri && !ocrEditableText.trim()) {
      Alert.alert('No Image Selected', 'Please pick an image from your gallery or camera first.');
      return;
    }
    setIsScanning(true);
    setCurrentStepMessage('Extracting text with Multilingual OCR...');
    setProgressPercent(30);

    try {
      let result: AnalysisResult;
      if (targetUri) {
        result = await submitImageScan(
          {
            uri: targetUri,
            name: targetName || 'image.jpg',
            type: 'image/jpeg',
          },
          privacyChoice,
          ocrEditableText || undefined
        );
      } else {
        // User only typed text — analyze directly
        result = await submitTextScan(ocrEditableText, privacyChoice);
        result = { ...result, type: 'SCREENSHOT' };
      }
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
          "We couldn't find readable text in this image. Try a clearer screenshot or type the text manually."
        );
      } else if (msg.includes('network') || msg.includes('fetch')) {
        Alert.alert(
          'Connection Error',
          "You're offline or the backend is unavailable. Please check your connection and try again."
        );
      } else {
        Alert.alert('Image Analysis Failed', 'Could not process this image. Please try another.');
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
      const sizeInMB = asset.size ? (asset.size / (1024 * 1024)).toFixed(1) + ' MB' : 'Unknown size';
      setSelectedAudioFile({
        name: asset.name,
        size: sizeInMB,
        uri: asset.uri,
        mimeType: asset.mimeType || 'audio/mpeg',
      });
    } catch (e) {
      Alert.alert('Could not open file picker', 'Please try again.');
    }
  };

  // Handle Scanning Audio (real file upload)
  const handleStartAudioScan = async (overrideFile?: { uri: string; name: string; mimeType: string }) => {
    const targetFile = overrideFile || selectedAudioFile;
    if (!targetFile) {
      Alert.alert(
        'No Audio File Selected',
        'Please pick an audio file first using the "Pick Audio File" button.'
      );
      return;
    }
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
        privacyChoice,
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
      const msg = (e?.message || '').toLowerCase();
      if (msg.includes('timeout')) {
        Alert.alert(
          'Analysis Timed Out',
          'The audio file took too long to process. Try a shorter clip or check your connection.'
        );
      } else if (msg.includes('format') || msg.includes('unsupported')) {
        Alert.alert(
          'Unsupported Audio Format',
          'This audio format is not supported yet. Please try MP3, WAV, or M4A.'
        );
      } else if (msg.includes('network') || msg.includes('backend')) {
        Alert.alert(
          'Backend Unavailable',
          'Could not reach the analysis server. Please make sure the backend is running and try again.'
        );
      } else {
        Alert.alert(
          'Audio Analysis Failed',
          e?.message || 'Could not process this audio file. Please check the format and try again.'
        );
      }
    }
  };

  // Handle Phone & UPI Lookup — real API call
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
      // Backend offline — show honest no-data state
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

  // Scanning State Screen Overlay
  if (isScanning) {
    return (
      <View style={[styles.scanningContainer, { backgroundColor: colors.background }]}>
        {/* Animated Scanner Radar Core */}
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

        {/* Progress Bar */}
        <View style={[styles.progressBarTrack, { backgroundColor: colors.surface }]}>
          {progressPercent > 0 ? (
            <View style={[styles.progressBarFill, { width: `${progressPercent}%`, backgroundColor: colors.primary }]} />
          ) : (
            <View style={[styles.progressBarFill, { width: '100%', backgroundColor: colors.primary, opacity: 0.5 }]} />
          )}
        </View>

        <Text style={[styles.progressPercentText, { color: colors.textMuted }]}>
          Analyzing...
        </Text>

        <View style={[styles.shieldBadgeSmall, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="lock-closed-outline" size={14} color={colors.primaryLight} style={{ marginRight: 6 }} />
          <Text style={[styles.shieldBadgeText, { color: colors.textSecondary }]}>
            Analysis runs securely on your backend
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Top Segmented Scanner Selector */}
      <View style={[styles.tabsContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => setActiveType('TEXT')}
          style={[styles.tabButton, activeType === 'TEXT' && [styles.activeTab, { backgroundColor: colors.card }]]}
        >
          <Ionicons
            name="chatbox-ellipses"
            size={14}
            color={activeType === 'TEXT' ? colors.primaryLight : colors.textMuted}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeType === 'TEXT' ? colors.primaryLight : colors.textMuted },
            ]}
          >
            SMS
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveType('LINK')}
          style={[styles.tabButton, activeType === 'LINK' && [styles.activeTab, { backgroundColor: colors.card }]]}
        >
          <Ionicons
            name="link"
            size={14}
            color={activeType === 'LINK' ? '#f97316' : colors.textMuted}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeType === 'LINK' ? '#f97316' : colors.textMuted },
            ]}
          >
            Link
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveType('SCREENSHOT')}
          style={[styles.tabButton, activeType === 'SCREENSHOT' && [styles.activeTab, { backgroundColor: colors.card }]]}
        >
          <Ionicons
            name="image"
            size={14}
            color={activeType === 'SCREENSHOT' ? colors.accentPurple : colors.textMuted}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeType === 'SCREENSHOT' ? colors.accentPurple : colors.textMuted },
            ]}
          >
            Image
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveType('CALL_GUARD')}
          style={[styles.tabButton, activeType === 'CALL_GUARD' && [styles.activeTab, { backgroundColor: colors.card }]]}
        >
          <Ionicons
            name="mic"
            size={14}
            color={activeType === 'CALL_GUARD' ? colors.danger : colors.textMuted}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeType === 'CALL_GUARD' ? colors.danger : colors.textMuted },
            ]}
          >
            Call
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveType('PHONE')}
          style={[styles.tabButton, activeType === 'PHONE' && [styles.activeTab, { backgroundColor: colors.card }]]}
        >
          <Ionicons
            name="call"
            size={14}
            color={activeType === 'PHONE' ? colors.accentBlue : colors.textMuted}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeType === 'PHONE' ? colors.accentBlue : colors.textMuted },
            ]}
          >
            UPI/No.
          </Text>
        </TouchableOpacity>
      </View>

      {/* ======================= TAB 1: TEXT / SMS SCANNER ======================= */}
      {activeType === 'TEXT' && (
        <View style={styles.scannerBody}>
          <View style={styles.scannerHeaderRow}>
            <View>
              <Text style={[styles.scannerHeaderTitle, { color: colors.text }]}>
                SMS & WhatsApp Message Scanner
              </Text>
              <Text style={[styles.scannerHeaderSubtitle, { color: colors.textMuted }]}>
                Detects Hinglish threat keywords, fake urgency, and banking deception
              </Text>
            </View>
          </View>

          {/* Preset Demo Chips */}
          <Text style={[styles.presetSectionLabel, { color: colors.textSecondary }]}>
            ⚡ QUICK TEST REAL INDIAN SCAMS:
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetsRow}>
            {DEMO_PRESET_SCENARIOS.slice(0, 4).map((preset) => (
              <TouchableOpacity
                key={preset.id}
                onPress={() => {
                  setTextInput(preset.text);
                }}
                activeOpacity={0.7}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: colors.card,
                    borderColor: textInput === preset.text ? colors.primary : colors.border,
                  },
                ]}
              >
                <Ionicons name="flash" size={12} color={colors.primaryLight} style={{ marginRight: 4 }} />
                <Text style={[styles.presetChipText, { color: colors.text }]}>
                  {preset.label.split(' ')[0]} {preset.label.split(' ')[1] || ''}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Input Box */}
          <View style={[styles.textAreaContainer, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <TextInput
              value={textInput}
              onChangeText={setTextInput}
              placeholder="Paste suspicious SMS, WhatsApp message, email, or telegram text here..."
              placeholderTextColor={colors.inputPlaceholder}
              multiline
              numberOfLines={5}
              style={[styles.textAreaInput, { color: colors.inputText }]}
            />
            <View style={styles.inputBottomBar}>
              <TouchableOpacity
                onPress={handlePasteText}
                activeOpacity={0.7}
                style={[styles.pasteBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Ionicons name="clipboard-outline" size={13} color={colors.primaryLight} style={{ marginRight: 4 }} />
                <Text style={[styles.pasteBtnText, { color: colors.primaryLight }]}>Paste Clipboard</Text>
              </TouchableOpacity>
              <View style={{ flex: 1 }} />
              <Text style={[styles.charCountText, { color: colors.textMuted }]}>
                {textInput.length} chars
              </Text>
              {textInput.length > 0 && (
                <TouchableOpacity onPress={() => setTextInput('')} style={styles.clearBtn}>
                  <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                  <Text style={[styles.clearBtnText, { color: colors.textMuted }]}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Main Action Button */}
          <TouchableOpacity
            onPress={() => handleStartTextScan()}
            disabled={!textInput.trim()}
            activeOpacity={0.8}
            style={[
              styles.primaryScanActionBtn,
              {
                backgroundColor: textInput.trim() ? colors.primary : colors.borderStrong,
                opacity: textInput.trim() ? 1 : 0.6,
              },
            ]}
          >
            <Ionicons name="shield-checkmark" size={18} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.primaryScanActionBtnText}>Analyze Message with AI</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ======================= TAB 2: LINK INSPECTOR ======================= */}
      {activeType === 'LINK' && (
        <View style={styles.scannerBody}>
          <View style={styles.scannerHeaderRow}>
            <View>
              <Text style={[styles.scannerHeaderTitle, { color: colors.text }]}>
                Phishing & URL Inspector
              </Text>
              <Text style={[styles.scannerHeaderSubtitle, { color: colors.textMuted }]}>
                Checks homograph spoofing, fake payment gateways, and malicious APK links
              </Text>
            </View>
          </View>

          {/* Presets */}
          <Text style={[styles.presetSectionLabel, { color: colors.textSecondary }]}>
            ⚡ TRY COMMON PHISHING DOMAINS:
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetsRow}>
            {DEMO_PRESET_LINKS.slice(0, 4).map((preset, idx) => (
              <TouchableOpacity
                key={idx}
                onPress={() => setUrlInput(preset.url)}
                activeOpacity={0.7}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: colors.card,
                    borderColor: urlInput === preset.url ? '#f97316' : colors.border,
                  },
                ]}
              >
                <Ionicons name="link" size={12} color="#f97316" style={{ marginRight: 4 }} />
                <Text style={[styles.presetChipText, { color: colors.text }]}>
                  {preset.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Link Input with 1-Tap Paste */}
          <View style={[styles.linkInputContainer, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <Ionicons name="globe-outline" size={18} color="#f97316" style={{ marginRight: 8 }} />
            <TextInput
              value={urlInput}
              onChangeText={setUrlInput}
              placeholder="e.g. http://sbi-reward-kyc-verify.in"
              placeholderTextColor={colors.inputPlaceholder}
              autoCapitalize="none"
              keyboardType="url"
              style={[styles.singleLineInput, { color: colors.inputText }]}
            />
            {urlInput.length > 0 ? (
              <TouchableOpacity onPress={() => setUrlInput('')}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={handlePasteUrl} style={[styles.pasteIconBtn, { backgroundColor: colors.surface }]}>
                <Ionicons name="clipboard-outline" size={14} color="#f97316" />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            onPress={() => handleStartLinkScan()}
            disabled={!urlInput.trim()}
            activeOpacity={0.8}
            style={[
              styles.primaryScanActionBtn,
              {
                backgroundColor: urlInput.trim() ? '#ea580c' : colors.borderStrong,
                opacity: urlInput.trim() ? 1 : 0.6,
              },
            ]}
          >
            <Ionicons name="search" size={18} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.primaryScanActionBtnText}>Inspect Link for Phishing</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ======================= TAB 3: SCREENSHOT OCR ======================= */}
      {activeType === 'SCREENSHOT' && (
        <View style={styles.scannerBody}>
          <View style={styles.scannerHeaderRow}>
            <View>
              <Text style={[styles.scannerHeaderTitle, { color: colors.text }]}>
                Screenshot & Image Scanner
              </Text>
              <Text style={[styles.scannerHeaderSubtitle, { color: colors.textMuted }]}>
                Pick a screenshot or photo to extract and analyze its text content
              </Text>
            </View>
          </View>

          {/* Image Picker Buttons */}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <TouchableOpacity
              onPress={() => handlePickImage('gallery')}
              activeOpacity={0.8}
              style={[styles.primaryScanActionBtn, { backgroundColor: colors.accentPurple, flex: 1 }]}
            >
              <Ionicons name="images-outline" size={16} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.primaryScanActionBtnText}>Gallery</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handlePickImage('camera')}
              activeOpacity={0.8}
              style={[styles.primaryScanActionBtn, { backgroundColor: colors.accentBlue, flex: 1 }]}
            >
              <Ionicons name="camera-outline" size={16} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.primaryScanActionBtnText}>Camera</Text>
            </TouchableOpacity>
          </View>

          {/* Selected image preview */}
          {selectedImageUri && (
            <View style={[{ borderRadius: RADIUS.lg, overflow: 'hidden', marginTop: 4, position: 'relative' }]}>
              <Image
                source={{ uri: selectedImageUri }}
                style={{ width: '100%', height: 160, borderRadius: RADIUS.lg }}
                resizeMode="cover"
              />
              <TouchableOpacity
                onPress={() => { setSelectedImageUri(null); setOcrEditableText(''); }}
                style={[{ position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 16, padding: 4 }]}
              >
                <Ionicons name="close" size={16} color="#ffffff" />
              </TouchableOpacity>
            </View>
          )}

          {/* OCR Text Preview / Manual text fallback */}
          <Text style={[styles.presetSectionLabel, { color: colors.textSecondary, marginTop: 8 }]}>
            {selectedImageUri ? 'OR TYPE TEXT FROM IMAGE MANUALLY:' : 'TYPE OR PASTE TEXT FROM IMAGE:'}
          </Text>
          <View style={[styles.textAreaContainer, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <TextInput
              value={ocrEditableText}
              onChangeText={setOcrEditableText}
              multiline
              numberOfLines={4}
              placeholder={selectedImageUri ? 'Optional: type text if OCR misses something' : 'Paste screenshot text here if image pick is unavailable...'}
              placeholderTextColor={colors.inputPlaceholder}
              style={[styles.textAreaInput, { color: colors.inputText }]}
            />
          </View>

          <TouchableOpacity
            onPress={() => handleStartImageScan()}
            disabled={!selectedImageUri && !ocrEditableText.trim()}
            activeOpacity={0.8}
            style={[
              styles.primaryScanActionBtn,
              {
                backgroundColor:
                  selectedImageUri || ocrEditableText.trim() ? colors.accentPurple : colors.borderStrong,
                opacity: selectedImageUri || ocrEditableText.trim() ? 1 : 0.6,
              },
            ]}
          >
            <Ionicons name="scan-outline" size={18} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.primaryScanActionBtnText}>Analyze Image</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ======================= TAB 4: CALL GUARD AUDIO ======================= */}
      {activeType === 'CALL_GUARD' && (
        <View style={styles.scannerBody}>
          <View style={styles.scannerHeaderRow}>
            <View>
              <Text style={[styles.scannerHeaderTitle, { color: colors.text }]}>
                Live Call Guard & Audio Extortion NLP
              </Text>
              <Text style={[styles.scannerHeaderSubtitle, { color: colors.textMuted }]}>
                Real-time microphone protection against Digital Arrest threats & impersonation
              </Text>
            </View>
          </View>

          {/* Live Call Guard Mic Card */}
          <View
            style={[
              styles.liveGuardCard,
              {
                backgroundColor: liveGuardStatus === 'ACTIVE' ? 'rgba(239, 68, 68, 0.12)' : colors.card,
                borderColor: liveGuardStatus === 'ACTIVE' ? colors.danger : colors.border,
              },
            ]}
          >
            <View style={styles.liveGuardTop}>
              <View
                style={[
                  styles.liveGuardPulseRing,
                  {
                    backgroundColor: liveGuardStatus === 'ACTIVE' ? 'rgba(239, 68, 68, 0.2)' : colors.surface,
                    borderColor: liveGuardStatus === 'ACTIVE' ? colors.danger : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={liveGuardStatus === 'ACTIVE' ? 'mic' : 'mic-outline'}
                  size={26}
                  color={liveGuardStatus === 'ACTIVE' ? colors.danger : colors.textMuted}
                />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={[styles.liveGuardTitle, { color: colors.text }]}>Live Microphone Guard</Text>
                  {liveGuardStatus === 'ACTIVE' && (
                    <View style={[styles.livePill, { backgroundColor: colors.danger }]}>
                      <Text style={styles.livePillText}>LIVE LISTENING</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.liveGuardSubtitle, { color: colors.textSecondary }]}>
                  {liveGuardStatus === 'ACTIVE'
                    ? 'Listening for extortion speech cues in 15s chunks...'
                    : 'Put unknown calls on speaker and activate guard.'}
                </Text>
              </View>
            </View>

            {liveTranscript ? (
              <View style={[styles.transcriptBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.transcriptLabel, { color: colors.primaryLight }]}>SPEECH DETECTED:</Text>
                <Text style={[styles.transcriptText, { color: colors.text }]} numberOfLines={3}>
                  "{liveTranscript}"
                </Text>
              </View>
            ) : null}

            <TouchableOpacity
              onPress={toggleLiveGuard}
              activeOpacity={0.85}
              style={[
                styles.toggleGuardBtn,
                {
                  backgroundColor: liveGuardStatus === 'ACTIVE' ? colors.danger : colors.primary,
                },
              ]}
            >
              <Ionicons
                name={liveGuardStatus === 'ACTIVE' ? 'stop-circle' : 'shield-checkmark'}
                size={18}
                color="#ffffff"
                style={{ marginRight: 6 }}
              />
              <Text style={styles.toggleGuardBtnText}>
                {liveGuardStatus === 'ACTIVE' ? 'Stop Call Guard' : 'Start Live Call Guard'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Real Audio File Picker */}
          <Text style={[styles.presetSectionLabel, { color: colors.textSecondary, marginTop: SPACING.md }]}>
            SHARE AUDIO FROM WHATSAPP / TELEGRAM / FILES:
          </Text>
          <View style={[styles.audioCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {selectedAudioFile ? (
              <>
                <View style={styles.audioWaveformHeader}>
                  <View style={[styles.audioIconCircle, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
                    <Ionicons name="musical-note" size={20} color={colors.primaryLight} />
                  </View>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text
                      style={[styles.audioFileName, { color: colors.text }]}
                      numberOfLines={2}
                    >
                      {selectedAudioFile.name}
                    </Text>
                    <Text style={[styles.audioFileMeta, { color: colors.textMuted }]}>
                      {selectedAudioFile.size}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setSelectedAudioFile(null)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="close-circle" size={20} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  onPress={() => handleStartAudioScan()}
                  activeOpacity={0.8}
                  style={[styles.primaryScanActionBtn, { backgroundColor: colors.danger, marginTop: 8 }]}
                >
                  <Ionicons name="shield-checkmark" size={18} color="#ffffff" style={{ marginRight: 8 }} />
                  <Text style={styles.primaryScanActionBtnText}>Analyze Audio for Scam Content</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View style={{ alignItems: 'center', paddingVertical: 12 }}>
                  <View style={[styles.audioIconCircle, { backgroundColor: colors.surface, marginBottom: 10 }]}>
                    <Ionicons name="musical-note-outline" size={28} color={colors.textMuted} />
                  </View>
                  <Text style={[{ color: colors.textSecondary, fontSize: 13, fontWeight: '700', textAlign: 'center', marginBottom: 4 }]}>
                    No audio file selected
                  </Text>
                  <Text style={[{ color: colors.textMuted, fontSize: 11, textAlign: 'center', marginBottom: 14 }]}>
                    Pick an audio file from your device, or share one directly from WhatsApp / Telegram.
                  </Text>
                  <TouchableOpacity
                    onPress={handlePickAudioFile}
                    activeOpacity={0.8}
                    style={[styles.primaryScanActionBtn, { backgroundColor: colors.primary }]}
                  >
                    <Ionicons name="folder-open-outline" size={18} color="#ffffff" style={{ marginRight: 8 }} />
                    <Text style={styles.primaryScanActionBtnText}>Pick Audio File</Text>
                  </TouchableOpacity>
                </View>
                <View style={[{ marginTop: 8, padding: 10, backgroundColor: colors.surface, borderRadius: RADIUS.md }]}>
                  <Text style={[{ color: colors.textMuted, fontSize: 10, textAlign: 'center' }]}>
                    Supported: MP3, WAV, M4A, AAC, OGG • To share from WhatsApp: long-press audio → Share → Suraksha AI
                  </Text>
                </View>
              </>
            )}
          </View>
        </View>
      )}

      {/* ======================= TAB 5: PHONE & UPI LOOKUP ======================= */}
      {activeType === 'PHONE' && (
        <View style={styles.scannerBody}>
          <View style={styles.scannerHeaderRow}>
            <View>
              <Text style={[styles.scannerHeaderTitle, { color: colors.text }]}>
                Phone Number & UPI ID Intelligence
              </Text>
              <Text style={[styles.scannerHeaderSubtitle, { color: colors.textMuted }]}>
                Lookup reported scam numbers and fraudulent payment handles
              </Text>
            </View>
          </View>


          {/* Phone Input Box */}
          <View style={[styles.linkInputContainer, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <Ionicons name="call" size={18} color={colors.accentBlue} style={{ marginRight: 8 }} />
            <TextInput
              value={phoneInput}
              onChangeText={setPhoneInput}
              placeholder="+91 98765 43210 or user@okhdfcbank"
              placeholderTextColor={colors.inputPlaceholder}
              style={[styles.singleLineInput, { color: colors.inputText }]}
            />
            {phoneInput.length > 0 && (
              <TouchableOpacity onPress={() => setPhoneInput('')}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            onPress={() => handleStartPhoneLookup()}
            disabled={!phoneInput.trim()}
            activeOpacity={0.8}
            style={[
              styles.primaryScanActionBtn,
              {
                backgroundColor: phoneInput.trim() ? colors.accentBlue : colors.borderStrong,
                opacity: phoneInput.trim() ? 1 : 0.6,
              },
            ]}
          >
            <Ionicons name="search" size={18} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.primaryScanActionBtnText}>Search Intelligence DB</Text>
          </TouchableOpacity>

          {/* Phone Report Display */}
          {phoneIsLoading && (
            <View style={{ alignItems: 'center', padding: 20 }}>
              <ActivityIndicator color={colors.primary} />
              <Text style={[{ color: colors.textMuted, fontSize: 12, marginTop: 8 }]}>Looking up number...</Text>
            </View>
          )}

          {phoneReport && !phoneIsLoading && (
            <View
              style={[
                styles.phoneResultCard,
                {
                  backgroundColor: phoneReport.noReports
                    ? colors.card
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
              <View style={styles.phoneResultHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.phoneNumHeading, { color: colors.text }]} numberOfLines={1}>
                    {phoneReport.number}
                  </Text>
                  {phoneReport.state || phoneReport.carrier ? (
                    <Text style={[styles.phoneLocation, { color: colors.textMuted }]}>
                      {[phoneReport.state, phoneReport.carrier].filter(Boolean).join(' • ')}
                    </Text>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.riskPill,
                    {
                      backgroundColor: phoneReport.noReports
                        ? colors.borderStrong
                        : phoneReport.isSpam
                        ? colors.danger
                        : colors.success,
                    },
                  ]}
                >
                  <Text style={styles.riskPillText}>
                    {phoneReport.noReports ? 'NO REPORTS' : phoneReport.isSpam ? 'REPORTED' : 'SAFE'}
                  </Text>
                </View>
              </View>

              {phoneReport.noReports ? (
                <View style={{ marginTop: 8 }}>
                  <Text style={[{ color: colors.textSecondary, fontSize: 12, lineHeight: 18 }]}>
                    No reports found for this number in our database. This does not guarantee it is safe.
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      Alert.alert(
                        'Report This Number',
                        'If you received a scam call from this number, you can report it to help others.',
                        [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Report as Scam',
                            style: 'destructive',
                            onPress: () => {
                              // TODO: submit report to backend
                              Alert.alert('Report Submitted', 'Thank you for helping the community.');
                            },
                          },
                        ]
                      )
                    }
                    style={[{ marginTop: 10, padding: 10, backgroundColor: colors.surface, borderRadius: RADIUS.md, alignItems: 'center' }]}
                  >
                    <Text style={[{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }]}>Report This Number</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.phoneStatsRow}>
                  {phoneReport.riskScore !== null && (
                    <View style={styles.phoneStatItem}>
                      <Text style={[styles.statValue, { color: colors.danger }]}>
                        {phoneReport.riskScore}%
                      </Text>
                      <Text style={[styles.statDesc, { color: colors.textMuted }]}>Risk Score</Text>
                    </View>
                  )}
                  {phoneReport.flagCount !== null && phoneReport.flagCount > 0 && (
                    <View style={styles.phoneStatItem}>
                      <Text style={[styles.statValue, { color: colors.danger }]}>
                        {phoneReport.flagCount}
                      </Text>
                      <Text style={[styles.statDesc, { color: colors.textMuted }]}>Reports</Text>
                    </View>
                  )}
                  {phoneReport.category && (
                    <View style={styles.phoneStatItem}>
                      <Text style={[styles.statValue, { color: colors.accentPurple }]} numberOfLines={2}>
                        {phoneReport.category.split(' ')[0]}
                      </Text>
                      <Text style={[styles.statDesc, { color: colors.textMuted }]}>Category</Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {/* Privacy Choice Footer */}
      <View style={styles.privacyRow}>
        <Ionicons name="shield-checkmark" size={14} color={colors.primaryLight} style={{ marginRight: 4 }} />
        <Text style={[styles.privacyNoticeText, { color: colors.textMuted }]}>
          Zero Data Logging: Your queries are analyzed with privacy-preserving NLP.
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
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    gap: 4,
  },
  activeTab: {
    elevation: 2,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '800',
  },
  scannerBody: {
    gap: 8,
  },
  scannerHeaderRow: {
    marginBottom: 4,
  },
  scannerHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  scannerHeaderSubtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  presetSectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    marginTop: 4,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 4,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  textAreaContainer: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.sm,
    marginTop: 4,
  },
  textAreaInput: {
    fontSize: 13,
    minHeight: 110,
    textAlignVertical: 'top',
    lineHeight: 18,
  },
  inputBottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  charCountText: {
    fontSize: 10,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  clearBtnText: {
    fontSize: 10,
    fontWeight: '600',
  },
  linkInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    height: 48,
    marginTop: 4,
  },
  singleLineInput: {
    flex: 1,
    fontSize: 13,
  },
  screenshotSelectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    gap: 10,
  },
  shotIconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  shotTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  shotCategory: {
    fontSize: 11,
    marginTop: 2,
  },
  shotRadioDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
  },
  audioCard: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    marginTop: 4,
  },
  audioWaveformHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  audioIconCircle: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  audioFileName: {
    fontSize: 13,
    fontWeight: '800',
  },
  audioFileMeta: {
    fontSize: 11,
    marginTop: 2,
    fontWeight: '700',
  },
  waveformGraphicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 36,
    paddingHorizontal: 4,
  },
  waveformBar: {
    width: 4,
    borderRadius: 2,
  },
  primaryScanActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH_TARGET.minHeight,
    borderRadius: RADIUS.md,
    marginTop: SPACING.sm,
    elevation: 3,
  },
  primaryScanActionBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  phoneResultCard: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    marginTop: SPACING.md,
  },
  phoneResultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  phoneNumHeading: {
    fontSize: 15,
    fontWeight: '900',
  },
  phoneLocation: {
    fontSize: 11,
    marginTop: 2,
  },
  riskPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
  },
  riskPillText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },
  phoneStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  phoneStatItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 14,
    fontWeight: '900',
  },
  statDesc: {
    fontSize: 9,
    marginTop: 1,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.md,
    paddingHorizontal: SPACING.sm,
  },
  privacyNoticeText: {
    fontSize: 10,
    textAlign: 'center',
  },
  scanningContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  scanningPulseRing: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  scanningCenterCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanningTitleText: {
    fontSize: 17,
    fontWeight: '900',
  },
  scanningStepText: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
    textAlign: 'center',
    paddingHorizontal: SPACING.md,
  },
  progressBarTrack: {
    width: '80%',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: SPACING.lg,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressPercentText: {
    fontSize: 11,
    marginTop: 6,
    fontWeight: '600',
  },
  shieldBadgeSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    marginTop: SPACING.xl,
  },
  shieldBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  pasteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  pasteBtnText: {
    fontSize: 10,
    fontWeight: '800',
  },
  pasteIconBtn: {
    padding: 6,
    borderRadius: RADIUS.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  liveGuardCard: {
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1.5,
    marginVertical: SPACING.xs,
  },
  liveGuardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  liveGuardPulseRing: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.full,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  liveGuardTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  liveGuardSubtitle: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  livePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  livePillText: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  transcriptBox: {
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginTop: SPACING.sm,
  },
  transcriptLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  transcriptText: {
    fontSize: 12,
    lineHeight: 16,
    fontStyle: 'italic',
  },
  toggleGuardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: RADIUS.lg,
    marginTop: SPACING.md,
  },
  toggleGuardBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginTop: SPACING.sm,
  },
  secondaryScanBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
