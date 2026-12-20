import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Linking,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { sendAssistantMessage, fetchAssistantHistory, clearAssistantHistory } from '../services/api/apiClient';
import { useTheme } from '../theme/ThemeContext';
import { TYPOGRAPHY } from '../theme/typography';
import { RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';
import { confirmAction, showAlert } from '../utils/alerts';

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
    text: "Hello! I'm your SURAKSHA AI Assistant. I can help you understand suspicious messages, identify potential online fraud, interpret scan results and use the security features of your app. How can I help you stay safe today?",
    timestamp: 'Just now',
  },
];

const SUGGESTIONS = [
  'How do I use SURAKSHA AI features?',
  'I shared my bank OTP with someone',
  'Someone says they are CBI police on video call',
  'Is scanning a QR code to receive money safe?',
  'Mera UPI fraud ho gaya, ab kya karoon?',
];

interface AssistantScreenProps {
  initialPrompt?: string;
}

export const AssistantScreen: React.FC<AssistantScreenProps> = ({ initialPrompt }) => {
  const { colors } = useTheme();
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [lastUserQuery, setLastUserQuery] = useState<string | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const sentInitialPromptRef = useRef<string | null>(null);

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
      } catch (e) { }
    })();
  }, []);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim() && sentInitialPromptRef.current !== initialPrompt) {
      sentInitialPromptRef.current = initialPrompt;
      handleSend(initialPrompt);
    }
  }, [initialPrompt]);

  // Auto-scroll to bottom whenever messages change
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 80);
    }
  }, [messages, isTyping]);

  const handleSend = async (userQuery: string) => {
    if (!userQuery.trim() || isTyping) return;
    setLastUserQuery(userQuery.trim());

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
          text: 'Network unavailable. Official authorities and banks never ask for OTPs or urgent money transfers over messaging or video calls.',
          timestamp: 'Just now',
          actionSteps: ['Call 1930 Cybercrime Helpline if you suspect financial fraud.'],
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleClear = () => {
    confirmAction(
      'Clear Chat',
      'Delete conversation history from secure backend?',
      async () => {
        await clearAssistantHistory();
        setMessages(INITIAL_MESSAGES);
      },
      'Clear All',
      true
    );
  };

  const dialHelpline = (num: string) => {
    Linking.openURL(`tel:${num}`);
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
                TYPOGRAPHY.label,
                { color: msg.isUrgent ? colors.danger : colors.primary, marginBottom: 4 },
              ]}
            >
              {msg.isUrgent ? 'Immediate steps' : 'Recommended next steps'}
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

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
          {!isUser ? (
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity
                onPress={async () => {
                  await Clipboard.setStringAsync(msg.text);
                  showAlert('Copied', 'Response copied to clipboard.');
                }}
              >
                <Text style={[TYPOGRAPHY.caption, { color: colors.primary }]}>Copy</Text>
              </TouchableOpacity>
              {lastUserQuery ? (
                <TouchableOpacity onPress={() => handleSend(lastUserQuery)}>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Retry</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            <View />
          )}
          <Text style={[TYPOGRAPHY.caption, { color: isUser ? '#d1fae5' : colors.textMuted, textAlign: 'right' }]}>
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
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View style={styles.titleRow}>
            <View style={[styles.botIcon, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
              <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
            </View>
            <View>
              <Text style={[TYPOGRAPHY.screenTitle, { color: colors.text }]}>SURAKSHA AI Assistant</Text>
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary, marginTop: 2 }]}>
                Official security guide. Dial 1930 for cyber fraud emergencies.
              </Text>
            </View>
          </View>

          <TouchableOpacity onPress={handleClear} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Messages List — flex:1 so it takes all available space between header and input */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messagesContainer}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            isTyping ? (
              <View style={[styles.typingBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 6 }} />
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  Generating response...
                </Text>
              </View>
            ) : null
          }
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          style={styles.flatList}
        />

        {/* Suggestion Pills */}
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={SUGGESTIONS}
          keyExtractor={(_, i) => `sug-${i}`}
          renderItem={({ item: sug }) => (
            <TouchableOpacity
              onPress={() => handleSend(sug)}
              style={[styles.sugPill, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]} numberOfLines={1}>
                {sug}
              </Text>
            </TouchableOpacity>
          )}
          style={styles.sugScroll}
          contentContainerStyle={{ paddingHorizontal: SPACING.lg }}
        />

        {/* Input Bar — always pinned above keyboard */}
        <View style={[styles.inputBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TextInput
            value={inputText}
            onChangeText={setInputText}
            placeholder="Ask safety assistant what to do..."
            placeholderTextColor={colors.inputPlaceholder}
            style={[styles.inputField, { color: colors.inputText }]}
            onSubmitEditing={() => handleSend(inputText)}
            returnKeyType="send"
            multiline={false}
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
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  kavContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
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
  flatList: {
    flex: 1,
  },
  messagesContainer: {
    paddingHorizontal: SPACING.lg,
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
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  sugScroll: {
    maxHeight: 42,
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
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.md,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderWidth: 1,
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
