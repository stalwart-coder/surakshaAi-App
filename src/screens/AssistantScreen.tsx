import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Linking,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Speech from 'expo-speech';
import * as FileSystem from 'expo-file-system';
import { Audio } from 'expo-av';
import {
  sendAssistantMessage,
  fetchAssistantHistory,
  clearAssistantHistory,
  submitAudioScan,
} from '../services/api/apiClient';
import {
  requestMicrophonePermission,
  isCallGuardActive,
  stopCallGuard,
} from '../services/audio/callGuardService';
import { useTheme } from '../theme/ThemeContext';
import { useSecurity } from '../store/securityStore';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';
import { confirmAction, showAlert } from '../utils/alerts';

export type AssistantActionType =
  | 'CALL_112'
  | 'CALL_1930'
  | 'OPEN_PORTAL'
  | 'OPEN_SOS'
  | 'OPEN_VAULT'
  | 'SCAN_LINK'
  | 'SCAN_TEXT';

interface ContextualAction {
  type: AssistantActionType;
  label: string;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  isUrgent?: boolean;
  recommendedHelpline?: string | null;
  actionSteps?: string[];
  suggestedResponse?: string | null;
  contextualActions?: ContextualAction[];
  detectedLanguage?: string;
}

interface AssistantScreenProps {
  initialPrompt?: string;
  onAction?: (action: AssistantActionType) => void;
}

const LANGUAGE_OPTIONS: Array<{ code: string; label: string }> = [
  { code: 'auto', label: 'Auto' },
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'hi-Latn', label: 'Hinglish' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'mr', label: 'मराठी' },
  { code: 'gu', label: 'ગુજરાતી' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'ml', label: 'മലയാളം' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ' },
  { code: 'or', label: 'ଓଡ଼ିଆ' },
  { code: 'as', label: 'অসমীয়া' },
  { code: 'ur', label: 'اردو' },
];

const TTS_LOCALE_MAP: Record<string, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  'hi-Latn': 'hi-IN',
  bn: 'bn-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  mr: 'mr-IN',
  gu: 'gu-IN',
  kn: 'kn-IN',
  ml: 'ml-IN',
  pa: 'pa-IN',
  or: 'en-IN',
  as: 'bn-IN',
  ur: 'ur-PK',
};

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'm-1',
    sender: 'assistant',
    text: "Hello! I'm your SURAKSHA AI Assistant. I can help you with threatening calls, blackmail, hacked accounts, OTP/UPI fraud, suspicious links, scan results, or phone security — in English, Hindi, Hinglish, and regional Indian languages. What happened?",
    timestamp: 'Just now',
  },
];

const SUGGESTIONS = [
  'Someone is threatening me over the phone. What should I do?',
  'Koi mujhe phone par dhamki de raha hai',
  'My WhatsApp account has been hacked',
  'Someone is threatening to leak my photos',
  'I accidentally shared my bank OTP',
  'I installed a suspicious APK',
];

export const AssistantScreen: React.FC<AssistantScreenProps> = ({
  initialPrompt,
  onAction,
}) => {
  const { colors } = useTheme();
  const { language: appLanguage } = useSecurity();
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputText, setInputText] = useState('');
  const [selectedLang, setSelectedLang] = useState<string>(appLanguage || 'auto');

  useEffect(() => {
    if (appLanguage && selectedLang !== 'auto') {
      setSelectedLang(appLanguage);
    }
  }, [appLanguage]);
  const [isTyping, setIsTyping] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [lastUserQuery, setLastUserQuery] = useState<string | null>(null);
  const [voiceState, setVoiceState] = useState<'IDLE' | 'RECORDING' | 'TRANSCRIBING'>('IDLE');

  const flatListRef = useRef<FlatList>(null);
  const sentInitialPromptRef = useRef<string | null>(null);
  const voiceRecordingRef = useRef<Audio.Recording | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const history = await fetchAssistantHistory();
        if (history.length > 0) {
          setMessages(
            history.map((h: any) => ({
              id: h.id,
              sender: h.sender,
              text: h.message,
              timestamp: new Date(h.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
              isUrgent: h.isUrgent,
              recommendedHelpline: h.recommendedHelpline,
              actionSteps: h.actionSteps,
              suggestedResponse: h.suggestedResponse,
              contextualActions: h.contextualActions,
              detectedLanguage: h.detectedLanguage,
            }))
          );
        }
      } catch {}
    })();

    return () => {
      Speech.stop();
      if (voiceRecordingRef.current) {
        voiceRecordingRef.current.stopAndUnloadAsync().catch(() => {});
        voiceRecordingRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (
      initialPrompt &&
      initialPrompt.trim() &&
      sentInitialPromptRef.current !== initialPrompt
    ) {
      sentInitialPromptRef.current = initialPrompt;
      handleSend(initialPrompt);
    }
  }, [initialPrompt]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 80);
    }
  }, [messages, isTyping]);

  const handleSend = async (userQuery: string) => {
    const clean = userQuery.trim();
    if (!clean || isTyping) return;

    setLastUserQuery(clean);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: clean,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsTyping(true);

    try {
      const res = await sendAssistantMessage(clean, 'default', selectedLang);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: res.reply,
          timestamp:
            res.timestamp ||
            new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
          isUrgent: res.isUrgent,
          recommendedHelpline: res.recommendedHelpline,
          actionSteps: res.actionSteps,
          suggestedResponse: res.suggestedResponse,
          contextualActions: res.contextualActions,
          detectedLanguage: res.detectedLanguage,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: 'Could not reach the SURAKSHA AI service right now. If you are in immediate physical danger, call 112. For financial cyber fraud, call 1930 or report at cybercrime.gov.in. Never share OTPs, PINs, or passwords.',
          timestamp: 'Just now',
          isUrgent: true,
          recommendedHelpline: '1930',
          contextualActions: [
            { type: 'CALL_112', label: 'Call 112' },
            { type: 'CALL_1930', label: 'Call 1930' },
            { type: 'OPEN_PORTAL', label: 'cybercrime.gov.in' },
          ],
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleToggleVoiceInput = async () => {
    if (voiceState === 'TRANSCRIBING') return;

    if (voiceState === 'RECORDING') {
      setVoiceState('TRANSCRIBING');
      const rec = voiceRecordingRef.current;
      voiceRecordingRef.current = null;
      if (!rec) {
        setVoiceState('IDLE');
        return;
      }

      let uri: string | null = null;
      try {
        await rec.stopAndUnloadAsync();
        uri = rec.getURI();
      } catch {
        uri = null;
      }

      if (!uri) {
        setVoiceState('IDLE');
        showAlert('Voice Input', 'Could not capture audio. Please try again.');
        return;
      }

      try {
        const result = await submitAudioScan(
          { uri, name: `assistant_voice_${Date.now()}.m4a`, type: 'audio/m4a' },
          'NO_HISTORY'
        );
        const transcript = (result.inputContent || '').trim();
        if (transcript) {
          setInputText(transcript);
        } else {
          showAlert('No Speech Detected', 'Please speak clearly and try again.');
        }
      } catch (e: any) {
        showAlert(
          'Voice Input Unavailable',
          e?.message || 'Could not transcribe voice right now. Please type your question.'
        );
      } finally {
        FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
        setVoiceState('IDLE');
      }
      return;
    }

    // Start recording — stop Call Guard first so only one recorder is ever active
    Speech.stop();
    setSpeakingId(null);
    if (isCallGuardActive()) {
      await stopCallGuard();
    }

    const granted = await requestMicrophonePermission();
    if (!granted) {
      showAlert(
        'Microphone Permission Required',
        'Enable microphone access in Android Settings to use voice input.'
      );
      return;
    }

    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      voiceRecordingRef.current = recording;
      setVoiceState('RECORDING');
    } catch {
      voiceRecordingRef.current = null;
      setVoiceState('IDLE');
      showAlert('Microphone Busy', 'Close any other recording app and try again.');
    }
  };

  const handleSpeakMessage = (msg: ChatMessage) => {
    if (speakingId === msg.id) {
      Speech.stop();
      setSpeakingId(null);
      return;
    }
    Speech.stop();
    const langCode =
      selectedLang !== 'auto' ? selectedLang : msg.detectedLanguage || 'en';
    const locale = TTS_LOCALE_MAP[langCode] || 'en-IN';
    const fullText = [
      msg.text,
      ...(msg.actionSteps || []),
      msg.suggestedResponse ? `Suggested response: ${msg.suggestedResponse}` : '',
    ]
      .filter(Boolean)
      .join('. ');

    setSpeakingId(msg.id);
    Speech.speak(fullText, {
      language: locale,
      onDone: () => setSpeakingId(null),
      onStopped: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  const executeContextualAction = (action: ContextualAction) => {
    if (action.type === 'CALL_112') {
      Linking.openURL('tel:112').catch(() =>
        showAlert('Emergency Dialer', 'Please dial 112 on your phone.')
      );
      return;
    }
    if (action.type === 'CALL_1930') {
      Linking.openURL('tel:1930').catch(() =>
        showAlert('Cyber Helpline', 'Please dial 1930 on your phone.')
      );
      return;
    }
    if (action.type === 'OPEN_PORTAL') {
      Linking.openURL('https://cybercrime.gov.in/').catch(() => {});
      return;
    }
    onAction?.(action.type);
  };

  const handleClear = () => {
    confirmAction(
      'Clear Chat',
      'Delete conversation history from your account?',
      async () => {
        Speech.stop();
        setSpeakingId(null);
        await clearAssistantHistory();
        setMessages(INITIAL_MESSAGES);
      },
      'Clear All',
      true
    );
  };

  const renderMessage = ({ item: msg }: { item: ChatMessage }) => {
    const isUser = msg.sender === 'user';
    return (
      <View
        style={[
          styles.messageBubble,
          {
            alignSelf: isUser ? 'flex-end' : 'flex-start',
            backgroundColor: isUser ? colors.primary : colors.card,
            borderColor: isUser ? colors.primaryHover : colors.border,
          },
        ]}
      >
        <Text
          style={[
            TYPOGRAPHY.bodyRegular,
            { color: isUser ? '#ffffff' : colors.text },
          ]}
        >
          {msg.text}
        </Text>

        {msg.actionSteps && msg.actionSteps.length > 0 && (
          <View
            style={[
              styles.actionStepsCard,
              {
                backgroundColor: msg.isUrgent
                  ? colors.dangerSurface
                  : colors.surface,
                borderColor: msg.isUrgent ? colors.danger : colors.border,
              },
            ]}
          >
            <Text
              style={[
                TYPOGRAPHY.label,
                {
                  color: msg.isUrgent ? colors.danger : colors.primary,
                  marginBottom: 4,
                },
              ]}
            >
              {msg.isUrgent ? 'Immediate steps' : 'Recommended steps'}
            </Text>
            {msg.actionSteps.map((st, idx) => (
              <Text
                key={idx}
                style={[
                  TYPOGRAPHY.subTextMedium,
                  {
                    color: msg.isUrgent ? colors.text : colors.textSecondary,
                    marginBottom: 2,
                  },
                ]}
              >
                {st}
              </Text>
            ))}
          </View>
        )}

        {msg.suggestedResponse ? (
          <View
            style={[
              styles.actionStepsCard,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
              },
            ]}
          >
            <Text
              style={[
                TYPOGRAPHY.caption,
                { color: colors.primary, fontWeight: '700', marginBottom: 2 },
              ]}
            >
              Suggested safe response
            </Text>
            <Text style={[TYPOGRAPHY.subText, { color: colors.text }]}>
              "{msg.suggestedResponse}"
            </Text>
            <TouchableOpacity
              onPress={async () => {
                await Clipboard.setStringAsync(msg.suggestedResponse!);
                showAlert('Copied', 'Suggested response copied.');
              }}
              style={{ marginTop: 6, alignSelf: 'flex-start' }}
            >
              <Text
                style={[
                  TYPOGRAPHY.caption,
                  { color: colors.primary, fontWeight: '700' },
                ]}
              >
                Copy response
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {msg.contextualActions && msg.contextualActions.length > 0 && (
          <View style={styles.contextualRow}>
            {msg.contextualActions.map((act, idx) => {
              const isEmergency =
                act.type === 'CALL_112' || act.type === 'CALL_1930';
              return (
                <TouchableOpacity
                  key={`${act.type}-${idx}`}
                  onPress={() => executeContextualAction(act)}
                  style={[
                    styles.contextActionBtn,
                    {
                      backgroundColor: isEmergency
                        ? colors.danger
                        : colors.surface,
                      borderColor: isEmergency ? colors.danger : colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={
                      isEmergency
                        ? 'call-outline'
                        : act.type === 'OPEN_PORTAL'
                        ? 'globe-outline'
                        : act.type === 'OPEN_VAULT'
                        ? 'lock-closed-outline'
                        : 'shield-checkmark-outline'
                    }
                    size={12}
                    color={isEmergency ? '#ffffff' : colors.primary}
                  />
                  <Text
                    style={[
                      TYPOGRAPHY.caption,
                      {
                        color: isEmergency ? '#ffffff' : colors.text,
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {act.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 6,
          }}
        >
          {!isUser ? (
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <TouchableOpacity
                onPress={() => handleSpeakMessage(msg)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}
              >
                <Ionicons
                  name={
                    speakingId === msg.id
                      ? 'stop-circle-outline'
                      : 'volume-high-outline'
                  }
                  size={14}
                  color={colors.primary}
                />
                <Text style={[TYPOGRAPHY.caption, { color: colors.primary }]}>
                  {speakingId === msg.id ? 'Stop' : 'Listen'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={async () => {
                  await Clipboard.setStringAsync(msg.text);
                  showAlert('Copied', 'Response copied to clipboard.');
                }}
              >
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  Copy
                </Text>
              </TouchableOpacity>

              {lastUserQuery ? (
                <TouchableOpacity onPress={() => handleSend(lastUserQuery)}>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                    Retry
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            <View />
          )}
          <Text
            style={[
              TYPOGRAPHY.caption,
              {
                color: isUser ? '#d1fae5' : colors.textMuted,
                textAlign: 'right',
              },
            ]}
          >
            {msg.timestamp}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.kavContainer}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View style={styles.titleRow}>
            <View
              style={[
                styles.botIcon,
                {
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color={colors.primary}
              />
            </View>
            <View>
              <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>
                SURAKSHA AI Assistant
              </Text>
              <Text
                style={[
                  TYPOGRAPHY.caption,
                  { color: colors.textSecondary, marginTop: 1 },
                ]}
              >
                Multilingual digital safety guide · 112 / 1930
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={handleClear}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Language Selector Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.langStrip}
          contentContainerStyle={{ paddingHorizontal: SPACING.lg, gap: 6 }}
        >
          {LANGUAGE_OPTIONS.map((lang) => {
            const active = selectedLang === lang.code;
            return (
              <TouchableOpacity
                key={lang.code}
                onPress={() => setSelectedLang(lang.code)}
                style={[
                  styles.langPill,
                  {
                    backgroundColor: active ? colors.primary : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    TYPOGRAPHY.caption,
                    { color: active ? '#ffffff' : colors.textSecondary },
                  ]}
                >
                  {lang.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Messages */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messagesContainer}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            isTyping ? (
              <View
                style={[
                  styles.typingBox,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <ActivityIndicator
                  size="small"
                  color={colors.primary}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}
                >
                  Preparing safety guidance...
                </Text>
              </View>
            ) : null
          }
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: true })
          }
          style={styles.flatList}
        />

        {/* Quick Prompts */}
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={SUGGESTIONS}
          keyExtractor={(_, i) => `sug-${i}`}
          renderItem={({ item: sug }) => (
            <TouchableOpacity
              onPress={() => handleSend(sug)}
              style={[
                styles.sugPill,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text
                style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {sug}
              </Text>
            </TouchableOpacity>
          )}
          style={styles.sugScroll}
          contentContainerStyle={{ paddingHorizontal: SPACING.lg }}
        />

        {/* Input Bar with Voice Input */}
        <View
          style={[
            styles.inputBar,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <TouchableOpacity
            onPress={handleToggleVoiceInput}
            disabled={voiceState === 'TRANSCRIBING'}
            style={[
              styles.micBtn,
              {
                backgroundColor:
                  voiceState === 'RECORDING' ? colors.danger : colors.surface,
              },
            ]}
            accessibilityLabel="Voice input"
          >
            {voiceState === 'TRANSCRIBING' ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons
                name={voiceState === 'RECORDING' ? 'stop' : 'mic-outline'}
                size={18}
                color={
                  voiceState === 'RECORDING' ? '#ffffff' : colors.primary
                }
              />
            )}
          </TouchableOpacity>

          <TextInput
            value={inputText}
            onChangeText={setInputText}
            placeholder={
              voiceState === 'RECORDING'
                ? 'Listening... tap stop when done'
                : voiceState === 'TRANSCRIBING'
                ? 'Transcribing speech...'
                : 'Ask about threats, scams, or safety...'
            }
            placeholderTextColor={colors.inputPlaceholder}
            style={[styles.inputField, { color: colors.inputText }]}
            onSubmitEditing={() => handleSend(inputText)}
            returnKeyType="send"
            multiline={false}
          />

          <TouchableOpacity
            onPress={() => handleSend(inputText)}
            disabled={!inputText.trim() || isTyping}
            style={[
              styles.sendBtn,
              {
                backgroundColor: colors.primary,
                opacity: inputText.trim() && !isTyping ? 1 : 0.5,
              },
            ]}
          >
            <Ionicons name="send" size={16} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  kavContainer: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs,
    borderBottomWidth: 1,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  botIcon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
  },
  langStrip: { maxHeight: 38, marginTop: 6 },
  langPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    justifyContent: 'center',
  },
  flatList: { flex: 1 },
  messagesContainer: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  messageBubble: {
    maxWidth: '92%',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
  },
  actionStepsCard: {
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    borderWidth: 1,
    marginTop: SPACING.sm,
  },
  contextualRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: SPACING.sm,
  },
  contextActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  typingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignSelf: 'flex-start',
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  sugScroll: { maxHeight: 40, marginVertical: SPACING.xs },
  sugPill: {
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderWidth: 1,
    marginRight: SPACING.xs,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.lg,
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.md,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderWidth: 1,
    minHeight: TOUCH_TARGET.minHeight,
  },
  micBtn: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  inputField: { fontSize: 13, flex: 1, paddingVertical: SPACING.xs },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: SPACING.xs,
  },
});
