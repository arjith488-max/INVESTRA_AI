import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
  SafeAreaView, ActivityIndicator, KeyboardAvoidingView, Platform
} from 'react-native';
import { Colors } from '../theme/colors';
import { mobileApi } from '../services/api';
import { showAlert } from '../utils/alert';
import { CopilotQueryResponse } from '../types';

interface InvestigationCopilotScreenProps {
  activeCaseId: string;
  onBack?: () => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'copilot';
  text: string;
  citations?: string[];
  provider?: string;
  isLlm?: boolean;
  timestamp: string;
}

const DEFAULT_SUGGESTIONS = [
  "What are the most suspicious threat indicators in this investigation?",
  "What happened first in the incident timeline?",
  "Which relationships are verified facts vs AI hypotheses?",
  "Why is this investigation rated high/critical risk?",
  "What additional evidence should be collected next?"
];

export const InvestigationCopilotScreen: React.FC<InvestigationCopilotScreenProps> = ({
  activeCaseId,
  onBack,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>(DEFAULT_SUGGESTIONS);
  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    // Initial welcome message
    setMessages([
      {
        id: 'msg-welcome',
        sender: 'copilot',
        text: `Hello Analyst. I am your INVESTRA AI Investigation Copilot for Case **${activeCaseId}**.\n\nI answer questions grounded strictly in the verified evidence vault, extracted observables, correlation graph, threat intelligence, and chronological timeline. All facts cite source artifacts.`,
        citations: [],
        isLlm: true,
        provider: 'investra_copilot',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);

    mobileApi.getCopilotSuggestions(activeCaseId)
      .then((res) => {
        if (res.suggestions && res.suggestions.length > 0) {
          setSuggestions(res.suggestions);
        }
      })
      .catch(() => {});
  }, [activeCaseId]);

  const handleSend = async (queryToSend?: string) => {
    const q = (queryToSend || inputText).trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setLoading(true);

    try {
      const res: CopilotQueryResponse = await mobileApi.queryCopilot(activeCaseId, q);

      const copilotMsg: ChatMessage = {
        id: `copilot-${Date.now()}`,
        sender: 'copilot',
        text: res.answer,
        citations: res.citations || [],
        isLlm: res.is_llm_generated,
        provider: res.provider,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages((prev) => [...prev, copilotMsg]);
      if (res.suggested_followups && res.suggested_followups.length > 0) {
        setSuggestions(res.suggested_followups);
      }
    } catch (err: any) {
      showAlert('Copilot Error', err.message || 'Could not retrieve answer from investigation copilot.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          {onBack && (
            <TouchableOpacity onPress={onBack} style={styles.backBtn}>
              <Text style={styles.backBtnText}>‹ Back</Text>
            </TouchableOpacity>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Investigation Copilot</Text>
            <Text style={styles.headerSubtitle}>Case: {activeCaseId} • Grounded Multi-Agent Q&A</Text>
          </View>
          <View style={styles.aiBadge}>
            <Text style={styles.aiBadgeText}>EVIDENCE GROUNDED</Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.chatScroll}
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
        >
          {/* Quick Suggestions Chips */}
          <View style={styles.suggestionsSection}>
            <Text style={styles.suggestionsHeading}>RECOMMENDED INVESTIGATION QUERIES:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
              {suggestions.map((sugg, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.chip}
                  activeOpacity={0.8}
                  onPress={() => handleSend(sugg)}
                  disabled={loading}
                >
                  <Text style={styles.chipText}>{sugg}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Messages */}
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            return (
              <View
                key={msg.id}
                style={[styles.msgWrapper, isUser ? styles.msgWrapperUser : styles.msgWrapperCopilot]}
              >
                <View style={[styles.msgBubble, isUser ? styles.bubbleUser : styles.bubbleCopilot]}>
                  {!isUser && (
                    <View style={styles.copilotMetaRow}>
                      <Text style={styles.copilotLabel}>INVESTRA FORENSIC COPILOT</Text>
                      {msg.provider && (
                        <View style={styles.providerTag}>
                          <Text style={styles.providerTagText}>
                            {msg.isLlm ? 'GEMINI 1.5 PRO' : 'DETERMINISTIC FORENSIC ENGINE'}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}

                  <Text style={[styles.msgText, isUser ? styles.msgTextUser : styles.msgTextCopilot]}>
                    {msg.text}
                  </Text>

                  {/* Evidence Citations */}
                  {msg.citations && msg.citations.length > 0 && (
                    <View style={styles.citationsBox}>
                      <Text style={styles.citationsHeading}>SUPPORTING EVIDENCE CITATIONS:</Text>
                      <View style={styles.citationsRow}>
                        {msg.citations.map((cite, cIdx) => (
                          <View key={cIdx} style={styles.citationPill}>
                            <Text style={styles.citationText}>📄 {cite}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  <Text style={[styles.timestamp, isUser ? styles.timestampUser : styles.timestampCopilot]}>
                    {msg.timestamp}
                  </Text>
                </View>
              </View>
            );
          })}

          {loading && (
            <View style={styles.loadingBubble}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.loadingText}>Synthesizing case observables and correlations...</Text>
            </View>
          )}

          {/* Safety Notice */}
          <View style={styles.safetyBox}>
            <Text style={styles.safetyText}>
              ⚖️ INVESTRA AI Guardrail: Copilot is an advisory assistant. Actions modifying system state or external blocking require designated human authorization.
            </Text>
          </View>
        </ScrollView>

        {/* Input Bar */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Ask a question about this investigation..."
            placeholderTextColor={Colors.textMuted}
            value={inputText}
            onChangeText={setInputText}
            multiline
            editable={!loading}
          />
          <TouchableOpacity
            style={[styles.sendButton, (!inputText.trim() || loading) && { opacity: 0.5 }]}
            activeOpacity={0.8}
            onPress={() => handleSend()}
            disabled={!inputText.trim() || loading}
          >
            <Text style={styles.sendButtonText}>Send</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.card,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    marginRight: 10,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  backBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.primary,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600',
    marginTop: 2,
  },
  aiBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  aiBadgeText: {
    fontSize: 8,
    fontWeight: '800',
    color: Colors.primary,
  },
  chatScroll: {
    padding: 16,
    paddingBottom: 24,
  },
  suggestionsSection: {
    marginBottom: 14,
  },
  suggestionsHeading: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  chipScroll: {
    flexDirection: 'row',
  },
  chip: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    marginRight: 8,
    maxWidth: 260,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  msgWrapper: {
    marginBottom: 14,
    flexDirection: 'row',
  },
  msgWrapperUser: {
    justifyContent: 'flex-end',
  },
  msgWrapperCopilot: {
    justifyContent: 'flex-start',
  },
  msgBubble: {
    maxWidth: '85%',
    borderRadius: 14,
    padding: 12,
  },
  bubbleUser: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 2,
  },
  bubbleCopilot: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderBottomLeftRadius: 2,
  },
  copilotMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  copilotLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0.5,
  },
  providerTag: {
    backgroundColor: Colors.surfaceSubtle,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  providerTagText: {
    fontSize: 7,
    fontWeight: '800',
    color: Colors.textMuted,
  },
  msgText: {
    fontSize: 12,
    lineHeight: 18,
  },
  msgTextUser: {
    color: Colors.textInverted,
  },
  msgTextCopilot: {
    color: Colors.textPrimary,
  },
  citationsBox: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  citationsHeading: {
    fontSize: 8,
    fontWeight: '800',
    color: Colors.textMuted,
    marginBottom: 4,
  },
  citationsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  citationPill: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  citationText: {
    fontSize: 9,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: Colors.textSecondary,
  },
  timestamp: {
    fontSize: 9,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  timestampUser: {
    color: 'rgba(255,255,255,0.7)',
  },
  timestampCopilot: {
    color: Colors.textMuted,
  },
  loadingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignSelf: 'flex-start',
    marginBottom: 12,
    gap: 8,
  },
  loadingText: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  safetyBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginTop: 10,
  },
  safetyText: {
    fontSize: 10,
    color: '#92400E',
    lineHeight: 14,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: Colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    maxHeight: 80,
    color: Colors.textPrimary,
  },
  sendButton: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonText: {
    color: Colors.textInverted,
    fontSize: 12,
    fontWeight: '800',
  },
});
