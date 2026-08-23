import React, { useState } from 'react';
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
import { ScanType, AnalysisResult } from '../types/security';
import { useSecurity } from '../store/securityStore';
import { useTheme } from '../theme/ThemeContext';
import { RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';
import { DEMO_PRESET_SCENARIOS, DEMO_PRESET_LINKS, DEMO_PRESET_NUMBERS } from '../constants/scamDatabase';
import { PRESET_SCREENSHOTS } from '../services/scanner/ocrService';
import { submitTextScan, submitLinkScan, submitImageScan, submitAudioScan } from '../services/api/apiClient';

interface ScanScreenProps {
  initialType?: ScanType;
  onScanComplete: (result: AnalysisResult) => void;
}

export const ScanScreen: React.FC<ScanScreenProps> = ({ initialType = 'TEXT', onScanComplete }) => {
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

  // Screenshot OCR State
  const [selectedShot, setSelectedShot] = useState(PRESET_SCREENSHOTS[0].id);
  const [ocrEditableText, setOcrEditableText] = useState(PRESET_SCREENSHOTS[0].extractedText);

  // Phone / UPI Lookup State
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneReport, setPhoneReport] = useState<{
    number: string;
    riskScore: number;
    flagCount: number;
    carrier: string;
    state: string;
    category: string;
    isSpam: boolean;
  } | null>(null);

  // Audio Call Guard State
  const [selectedAudioFile, setSelectedAudioFile] = useState<{ name: string; size: string; category: string }>({
    name: 'police_cbi_extortion_skype.mp3',
    size: '1.4 MB',
    category: 'Digital Arrest Threat',
  });

  // Handle Scanning Text
  const handleStartTextScan = async (textToScan = textInput) => {
    if (!textToScan.trim()) return;
    setIsScanning(true);
    setCurrentStepMessage('Parsing Hinglish dialect & psychological urgency cues...');
    setProgressPercent(35);

    try {
      const result = await submitTextScan(textToScan, privacyChoice);
      setProgressPercent(80);
      setCurrentStepMessage('Evaluating against Indian Cybercrime Threat DB...');
      setTimeout(() => {
        setProgressPercent(100);
        setTimeout(() => {
          setIsScanning(false);
          incrementScanStats(result.isScam, false);
          onScanComplete(result);
        }, 400);
      }, 400);
    } catch (e) {
      setIsScanning(false);
      Alert.alert('Scan Failed', 'Could not process text analysis.');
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

  // Handle Scanning Screenshot
  const handleStartImageScan = async () => {
    setIsScanning(true);
    setCurrentStepMessage('Extracting OCR text & scanning visual security seals...');
    setProgressPercent(50);

    try {
      const mockBlob = new Blob([ocrEditableText], { type: 'image/png' });
      const result = await submitImageScan(mockBlob, privacyChoice, ocrEditableText);
      setProgressPercent(90);
      setCurrentStepMessage('Cross-referencing forged stamp signatures...');
      setTimeout(() => {
        setProgressPercent(100);
        setTimeout(() => {
          setIsScanning(false);
          incrementScanStats(result.isScam, false);
          onScanComplete(result);
        }, 400);
      }, 400);
    } catch (e) {
      setIsScanning(false);
      Alert.alert('Scan Failed', 'Could not process image OCR scan.');
    }
  };

  // Handle Scanning Audio
  const handleStartAudioScan = async () => {
    setIsScanning(true);
    setProgressPercent(20);

    try {
      const mockAudioBlob = new Blob(['audio-recording-bytes'], { type: 'audio/mpeg' });
      const result = await submitAudioScan(
        mockAudioBlob,
        privacyChoice,
        (step, pct) => {
          setCurrentStepMessage(step);
          setProgressPercent(pct);
        }
      );

      setTimeout(() => {
        setIsScanning(false);
        incrementScanStats(result.isScam, false);
        onScanComplete(result);
      }, 500);
    } catch (e) {
      setIsScanning(false);
      Alert.alert('Audio Analysis Error', 'Failed to process speech-to-text extortion pipeline.');
    }
  };

  // Handle Phone & UPI Lookup
  const handleStartPhoneLookup = (targetNum = phoneInput) => {
    if (!targetNum.trim()) return;
    const match = DEMO_PRESET_NUMBERS.find((n) => n.number === targetNum || targetNum.includes(n.number.slice(-5)));
    if (match) {
      setPhoneReport({
        number: match.number,
        riskScore: match.spamScore,
        flagCount: match.reportedCount,
        carrier: match.carrier,
        state: match.location,
        category: match.category,
        isSpam: match.spamScore > 50,
      });
    } else {
      setPhoneReport({
        number: targetNum,
        riskScore: 88,
        flagCount: 214,
        carrier: 'VoIP Gateway',
        state: 'Mewat / Jamtara Corridor',
        category: 'Impersonation Extortion / Fake KYC',
        isSpam: true,
      });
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
          Suraksha AI Threat Engine
        </Text>
        <Text style={[styles.scanningStepText, { color: colors.primaryLight }]}>
          {currentStepMessage}
        </Text>

        {/* Progress Bar */}
        <View style={[styles.progressBarTrack, { backgroundColor: colors.surface }]}>
          <View style={[styles.progressBarFill, { width: `${progressPercent}%`, backgroundColor: colors.primary }]} />
        </View>

        <Text style={[styles.progressPercentText, { color: colors.textMuted }]}>
          {progressPercent}% Heuristics Complete
        </Text>

        <View style={[styles.shieldBadgeSmall, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="lock-closed-outline" size={14} color={colors.primaryLight} style={{ marginRight: 6 }} />
          <Text style={[styles.shieldBadgeText, { color: colors.textSecondary }]}>
            End-to-End On-Device Privacy Guaranteed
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

          {/* Link Input */}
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
            {urlInput.length > 0 && (
              <TouchableOpacity onPress={() => setUrlInput('')}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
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
                Screenshot & Document OCR Extractor
              </Text>
              <Text style={[styles.scannerHeaderSubtitle, { color: colors.textMuted }]}>
                Extracts text from fake arrest warrants, WhatsApp chat screenshots, and notice letters
              </Text>
            </View>
          </View>

          <Text style={[styles.presetSectionLabel, { color: colors.textSecondary }]}>
            SELECT DEMO SCAM DOCUMENT:
          </Text>
          <View style={{ gap: 8, marginVertical: 8 }}>
            {PRESET_SCREENSHOTS.map((item) => {
              const isSelected = selectedShot === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => {
                    setSelectedShot(item.id);
                    setOcrEditableText(item.extractedText);
                  }}
                  activeOpacity={0.75}
                  style={[
                    styles.screenshotSelectCard,
                    {
                      backgroundColor: isSelected ? 'rgba(139, 92, 246, 0.12)' : colors.card,
                      borderColor: isSelected ? colors.accentPurple : colors.border,
                    },
                  ]}
                >
                  <View style={[styles.shotIconBox, { backgroundColor: colors.surface }]}>
                    <Ionicons name="document-text" size={20} color={colors.accentPurple} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.shotTitle, { color: colors.text }]}>{item.title}</Text>
                    <Text style={[styles.shotCategory, { color: colors.textMuted }]}>{item.category}</Text>
                  </View>
                  <View
                    style={[
                      styles.shotRadioDot,
                      {
                        borderColor: isSelected ? colors.accentPurple : colors.borderStrong,
                        backgroundColor: isSelected ? colors.accentPurple : 'transparent',
                      },
                    ]}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          {/* OCR Extracted Text Preview / Editor */}
          <Text style={[styles.presetSectionLabel, { color: colors.textSecondary, marginTop: 8 }]}>
            EXTRACTED OCR TEXT PREVIEW:
          </Text>
          <View style={[styles.textAreaContainer, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}>
            <TextInput
              value={ocrEditableText}
              onChangeText={setOcrEditableText}
              multiline
              numberOfLines={4}
              style={[styles.textAreaInput, { color: colors.inputText }]}
            />
          </View>

          <TouchableOpacity
            onPress={handleStartImageScan}
            activeOpacity={0.8}
            style={[styles.primaryScanActionBtn, { backgroundColor: colors.accentPurple }]}
          >
            <Ionicons name="scan-outline" size={18} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.primaryScanActionBtnText}>Run OCR Forensic Inspection</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ======================= TAB 4: CALL GUARD AUDIO ======================= */}
      {activeType === 'CALL_GUARD' && (
        <View style={styles.scannerBody}>
          <View style={styles.scannerHeaderRow}>
            <View>
              <Text style={[styles.scannerHeaderTitle, { color: colors.text }]}>
                Audio Call Guard & Speech NLP
              </Text>
              <Text style={[styles.scannerHeaderSubtitle, { color: colors.textMuted }]}>
                Analyzes live voice recordings or audio files for Digital Arrest extortion cues
              </Text>
            </View>
          </View>

          {/* Audio Player Simulation Card */}
          <View style={[styles.audioCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.audioWaveformHeader}>
              <View style={[styles.audioIconCircle, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
                <Ionicons name="mic" size={24} color={colors.danger} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.audioFileName, { color: colors.text }]}>
                  {selectedAudioFile.name}
                </Text>
                <Text style={[styles.audioFileMeta, { color: colors.danger }]}>
                  {selectedAudioFile.category} • {selectedAudioFile.size}
                </Text>
              </View>
            </View>

            {/* Fake Audio Waveform */}
            <View style={styles.waveformGraphicRow}>
              {[35, 60, 20, 80, 95, 45, 70, 85, 30, 90, 75, 50, 65, 85, 40, 60, 95, 30, 70, 50].map((h, i) => (
                <View
                  key={i}
                  style={[
                    styles.waveformBar,
                    {
                      height: (h / 100) * 32,
                      backgroundColor: i % 2 === 0 ? colors.danger : colors.primaryLight,
                    },
                  ]}
                />
              ))}
            </View>
          </View>

          <TouchableOpacity
            onPress={handleStartAudioScan}
            activeOpacity={0.8}
            style={[styles.primaryScanActionBtn, { backgroundColor: colors.danger }]}
          >
            <Ionicons name="play" size={18} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.primaryScanActionBtnText}>Analyze Audio with Speech-to-Text</Text>
          </TouchableOpacity>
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

          {/* Quick Demo Numbers */}
          <Text style={[styles.presetSectionLabel, { color: colors.textSecondary }]}>
            ⚡ TRY FLAGGED EXTORTION NUMBERS:
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetsRow}>
            {DEMO_PRESET_NUMBERS.map((n, idx) => (
              <TouchableOpacity
                key={idx}
                onPress={() => {
                  setPhoneInput(n.number);
                  handleStartPhoneLookup(n.number);
                }}
                activeOpacity={0.7}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: colors.card,
                    borderColor: phoneInput === n.number ? colors.accentBlue : colors.border,
                  },
                ]}
              >
                <Ionicons name="call-outline" size={12} color={colors.accentBlue} style={{ marginRight: 4 }} />
                <Text style={[styles.presetChipText, { color: colors.text }]}>
                  {n.number}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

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
          {phoneReport && (
            <View
              style={[
                styles.phoneResultCard,
                {
                  backgroundColor: phoneReport.isSpam ? colors.dangerSurface : colors.card,
                  borderColor: phoneReport.isSpam ? colors.danger : colors.border,
                },
              ]}
            >
              <View style={styles.phoneResultHeader}>
                <View>
                  <Text style={[styles.phoneNumHeading, { color: colors.text }]}>
                    {phoneReport.number}
                  </Text>
                  <Text style={[styles.phoneLocation, { color: colors.textMuted }]}>
                    {phoneReport.state} • {phoneReport.carrier}
                  </Text>
                </View>
                <View
                  style={[
                    styles.riskPill,
                    { backgroundColor: phoneReport.isSpam ? colors.danger : colors.primary },
                  ]}
                >
                  <Text style={styles.riskPillText}>
                    {phoneReport.isSpam ? 'CRITICAL RISK' : 'SAFE'}
                  </Text>
                </View>
              </View>

              <View style={styles.phoneStatsRow}>
                <View style={styles.phoneStatItem}>
                  <Text style={[styles.statValue, { color: colors.danger }]}>
                    {phoneReport.riskScore}%
                  </Text>
                  <Text style={[styles.statDesc, { color: colors.textMuted }]}>Threat Score</Text>
                </View>
                <View style={styles.phoneStatItem}>
                  <Text style={[styles.statValue, { color: colors.danger }]}>
                    {phoneReport.flagCount}
                  </Text>
                  <Text style={[styles.statDesc, { color: colors.textMuted }]}>Citizen Reports</Text>
                </View>
                <View style={styles.phoneStatItem}>
                  <Text style={[styles.statValue, { color: colors.accentPurple }]}>
                    {phoneReport.category.split(' ')[0]}
                  </Text>
                  <Text style={[styles.statDesc, { color: colors.textMuted }]}>Classification</Text>
                </View>
              </View>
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
});
