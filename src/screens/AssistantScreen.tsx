import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Linking,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { sendAssistantMessage, fetchAssistantHistory, clearAssistantHistory } from '../services/api/apiClient';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  isUrgent?: boolean;
  recommendedHelpline?: string | null;
  actionSteps?: string[];
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'm-1',
    sender: 'assistant',
    text: 'Namaste! I am your Suraksha AI Safety Assistant, connected to real-time anti-extortion intelligence.\n\nIf you received a suspicious call, extortion demand, or suspect a scam, ask me for immediate guidance or tap a scenario below.',
    timestamp: 'Just now',
  },
];

const SUGGESTIONS = [
  'I shared my bank OTP with someone',
  'Someone says they are CBI police on video call',
  'Received SMS saying power will be cut tonight',
  'Caller says my family member is in jail',
  'I clicked a suspicious website link',
];

export const AssistantScreen: React.FC = () => {
  const { colors } = useTheme();
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);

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
              timestamp: new Date(h.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              isUrgent: h.isUrgent,
              recommendedHelpline: h.recommendedHelpline,
              actionSteps: h.actionSteps,
            }))
          );
        }
      } catch (e) {}
    })();
  }, []);

  const handleSend = async (userQuery: string) => {
    if (!userQuery.trim()) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: userQuery,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsTyping(true);

    try {
      const res = await sendAssistantMessage(userQuery);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: res.reply,
          timestamp: res.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isUrgent: res.isUrgent,
          recommendedHelpline: res.recommendedHelpline,
          actionSteps: res.actionSteps,
        },
      ]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: '⚠️ Network disconnected. Remember: Genuine police, courts, and banks NEVER demand immediate money transfers over Skype/WhatsApp or request OTPs.',
          timestamp: 'Just now',
          actionSteps: ['Dial 1930 Cyber Fraud Helpline immediately.'],
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleClear = () => {
    Alert.alert('Clear Chat', 'Delete conversation history from secure backend?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: async () => {
          await clearAssistantHistory();
          setMessages(INITIAL_MESSAGES);
        },
      },
    ]);
  };

  const dialHelpline = (num: string) => {
    Linking.openURL(`tel:${num}`);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={[styles.botIcon, { backgroundColor: colors.primaryMuted, borderColor: colors.primary }]}>
            <Ionicons name="sparkles" size={18} color={colors.primaryLight} />
          </View>
          <View>
            <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>Suraksha AI Assistant</Text>
            <Text style={[TYPOGRAPHY.bodyRegular, { color: colors.textSecondary, marginTop: 2 }]}>
              Real-time scam guidance & anti-extortion triage
            </Text>
          </View>
        </View>

        <TouchableOpacity onPress={handleClear}>
          <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      {/* Messages */}
      <ScrollView contentContainerStyle={styles.messagesContainer} showsVerticalScrollIndicator={false}>
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          return (
            <View
              key={msg.id}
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

              {/* Action Steps Pill List */}
              {msg.actionSteps && msg.actionSteps.length > 0 && (
                <View
                  style={[
                    styles.actionStepsCard,
                    {
                      backgroundColor: msg.isUrgent ? colors.dangerSurface : colors.surface,
                      borderColor: msg.isUrgent ? colors.danger : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.sectionTitle,
                      { color: msg.isUrgent ? colors.danger : colors.primaryLight, marginBottom: 4 },
                    ]}
                  >
                    {msg.isUrgent ? '🛑 IMMEDIATE ACTION REQUIRED:' : 'RECOMMENDED NEXT STEPS:'}
                  </Text>
                  {msg.actionSteps.map((st, idx) => (
                    <Text
                      key={idx}
                      style={[
                        TYPOGRAPHY.subTextMedium,
                        { color: msg.isUrgent ? colors.text : colors.textSecondary, marginBottom: 2 },
                      ]}
                    >
                      {st}
                    </Text>
                  ))}
                </View>
              )}

              {/* Helpline Quick Dialer */}
              {msg.recommendedHelpline && (
                <TouchableOpacity
                  onPress={() => dialHelpline(msg.recommendedHelpline!)}
                  style={[styles.helplineBtn, { backgroundColor: colors.danger }]}
                >
                  <Ionicons name="call" size={12} color="#ffffff" style={{ marginRight: 4 }} />
                  <Text style={[TYPOGRAPHY.caption, { color: '#ffffff', fontWeight: '800' }]}>
                    Call {msg.recommendedHelpline} Helpline Now
                  </Text>
                </TouchableOpacity>
              )}

              <Text style={[TYPOGRAPHY.caption, { color: isUser ? '#d1fae5' : colors.textMuted, marginTop: 4, textAlign: 'right' }]}>
                {msg.timestamp}
              </Text>
            </View>
          );
        })}

        {isTyping && (
          <View style={[styles.typingBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <ActivityIndicator size="small" color={colors.primaryLight} style={{ marginRight: 6 }} />
            <Text style={[TYPOGRAPHY.caption, { color: colors.primaryLight, fontStyle: 'italic' }]}>
              SurakshaNLP Backend is processing anti-extortion checks...
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Suggestion Pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sugScroll}>
        {SUGGESTIONS.map((sug, i) => (
          <TouchableOpacity
            key={i}
            onPress={() => handleSend(sug)}
            style={[styles.sugPill, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]} numberOfLines={1}>
              {sug}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Input Bar */}
      <View style={[styles.inputBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <TextInput
          value={inputText}
          onChangeText={setInputText}
          placeholder="Ask safety assistant what to do..."
          placeholderTextColor={colors.inputPlaceholder}
          style={[styles.inputField, { color: colors.inputText }]}
        />
        <TouchableOpacity
          onPress={() => handleSend(inputText)}
          disabled={!inputText.trim()}
          style={[
            styles.sendBtn,
            {
              backgroundColor: colors.primary,
              opacity: inputText.trim() ? 1 : 0.5,
            },
          ]}
        >
          <Ionicons name="send" size={16} color="#ffffff" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  botIcon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
  },
  messagesContainer: {
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  messageBubble: {
    maxWidth: '90%',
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
  helplineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    marginTop: SPACING.sm,
    alignSelf: 'flex-start',
  },
  typingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  sugScroll: {
    maxHeight: 38,
    marginVertical: SPACING.xs,
  },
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
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderWidth: 1,
    marginTop: 4,
    minHeight: TOUCH_TARGET.minHeight,
  },
  inputField: {
    fontSize: 13,
    flex: 1,
    paddingVertical: SPACING.xs,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: SPACING.xs,
  },
});
