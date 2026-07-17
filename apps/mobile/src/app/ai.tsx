/**
 * /ai — AI Assistant preview screen (Phase 3c).
 *
 * A non-live, aspirational chat-shell preview.
 * ALL data is from local MOCK_* constants — no backend/model/query calls.
 * Literal copy "Ask Sundae AI" is used throughout per spec.
 *
 * Token-only styling. No fontWeight anywhere — weight encoded in fontFamily.
 */

import React, { useState } from 'react'
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
} from 'react-native'
import { theme } from '../lib/theme'
import { BottomNav } from '../components/bottom-nav'
import { PreviewBanner } from '../components/preview-banner'
import { Icon } from '../components/ui/icon'

// ---------------------------------------------------------------------------
// MOCK DATA — no live queries, no Supabase calls
// ---------------------------------------------------------------------------

const MOCK_CONVERSATIONS = [
  {
    id: '1',
    role: 'user' as const,
    content: 'How much did I spend on groceries this month?',
  },
  {
    id: '2',
    role: 'assistant' as const,
    content:
      "You've spent $287.50 on groceries this month across 12 transactions at stores like Whole Foods, Trader Joe's, and Safeway. That's about 23% of your total spending, which is consistent with your budget.",
  },
  {
    id: '3',
    role: 'user' as const,
    content: 'What are my top spending categories?',
  },
  {
    id: '4',
    role: 'assistant' as const,
    content:
      'Your top spending categories this month are: 1) Groceries ($287.50), 2) Entertainment ($156.20), and 3) Transportation ($89.30). Would you like tips on how to optimize spending in any of these categories?',
  },
]

const MOCK_PROMPTS = [
  'How much did I spend on groceries?',
  'What are my top categories?',
  'Can you suggest budgets?',
  'Show me spending trends',
]

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function UserBubble({ content }: { content: string }) {
  return (
    <View style={bubbleStyles.userRow}>
      <View style={bubbleStyles.userBubble}>
        <Text style={bubbleStyles.userText}>{content}</Text>
      </View>
    </View>
  )
}

function AssistantBubble({ content }: { content: string }) {
  return (
    <View style={bubbleStyles.assistantRow}>
      {/* Bot avatar — lime-tinted circle */}
      <View style={bubbleStyles.botAvatar}>
        <Icon name="bot" size={16} color={theme.accent} strokeWidth={1.7} />
      </View>
      <View style={bubbleStyles.assistantBubble}>
        <Text style={bubbleStyles.assistantText}>{content}</Text>
      </View>
    </View>
  )
}

const bubbleStyles = StyleSheet.create({
  userRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 12,
  },
  userBubble: {
    backgroundColor: theme.accent,
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 14,
    maxWidth: '75%',
  },
  userText: {
    fontFamily: theme.font.regular,
    fontSize: 14,
    color: theme.ink,
    lineHeight: 20,
  },
  assistantRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
  },
  botAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.limeA15,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  assistantBubble: {
    backgroundColor: theme.cream,
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 14,
    maxWidth: '75%',
    flex: 1,
  },
  assistantText: {
    fontFamily: theme.font.regular,
    fontSize: 14,
    color: theme.ink,
    lineHeight: 20,
  },
})

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export default function AIAssistantScreen() {
  // No-op input state — never dispatched to any model/backend
  const [inputValue] = useState('')

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>AI Assistant</Text>
        <PreviewBanner />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Intro card — black card, lime bot icon, "Ask Sundae AI" literal copy */}
        <View style={styles.introCard}>
          {/* Lime-tinted circle holding a lime bot icon */}
          <View style={styles.introIconCircle}>
            <Icon name="bot" size={22} color={theme.accent} strokeWidth={1.7} />
          </View>

          {/* "Ask Sundae AI" — literal copy per spec */}
          <Text style={styles.introTitle}>Ask Sundae AI</Text>
          <Text style={styles.introSubtitle}>
            Get AI-powered tips to cut overspending and optimize your budget. Ask me anything about your expenses!
          </Text>
        </View>

        {/* Conversation */}
        <View style={styles.conversationSection}>
          {MOCK_CONVERSATIONS.map((msg) =>
            msg.role === 'user' ? (
              <UserBubble key={msg.id} content={msg.content} />
            ) : (
              <AssistantBubble key={msg.id} content={msg.content} />
            )
          )}
        </View>

        {/* Suggested prompt chips */}
        <View style={styles.promptsSection}>
          <Text style={styles.promptsLabel}>Suggested</Text>
          <View style={styles.promptsRow}>
            {MOCK_PROMPTS.map((prompt, idx) => (
              <Pressable
                key={idx}
                disabled
                style={styles.promptChip}
                accessibilityLabel={prompt}
                accessibilityState={{ disabled: true }}
              >
                <Text style={styles.promptChipText}>{prompt}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* No-op input row */}
        <View style={styles.inputRow}>
          <View style={styles.inputField}>
            <TextInput
              value={inputValue}
              editable={false}
              placeholder="Ask Sundae AI…"
              placeholderTextColor={theme.mutedDecorative}
              style={styles.inputText}
              accessibilityLabel="Ask Sundae AI — preview only, not functional"
            />
          </View>

          {/* No-op send button — lime circle with arrow-up-right */}
          <Pressable
            disabled
            style={styles.sendButton}
            accessibilityLabel="Send — preview only, not functional"
            accessibilityState={{ disabled: true }}
          >
            <Icon name="arrow-up-right" size={18} color={theme.ink} strokeWidth={2} />
          </Pressable>
        </View>

        {/* Bottom clearance for absolute BottomNav */}
        <View style={styles.bottomPad} />
      </ScrollView>

      <BottomNav active="ai" />
    </SafeAreaView>
  )
}

// ---------------------------------------------------------------------------
// Styles — token-only, no raw hex / rgba, no fontWeight
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 8,
    paddingHorizontal: 20,
    gap: 12,
    backgroundColor: theme.bg,
  },
  headerTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 28,
    color: theme.ink,
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
  },

  // Intro card
  introCard: {
    backgroundColor: theme.ink,
    borderRadius: 24,
    paddingVertical: 22,
    paddingHorizontal: 22,
    marginBottom: 20,
  },
  introIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.limeA15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  introTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 17,
    color: theme.surface,
    marginBottom: 6,
  },
  introSubtitle: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    color: theme.darkCardMuted,
    lineHeight: 20,
  },

  // Conversation
  conversationSection: {
    marginBottom: 20,
  },

  // Suggested prompts
  promptsSection: {
    marginBottom: 20,
  },
  promptsLabel: {
    fontFamily: theme.font.medium,
    fontSize: 13,
    color: theme.muted,
    marginBottom: 10,
  },
  promptsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  promptChip: {
    backgroundColor: theme.cream,
    borderRadius: theme.radius.pill,
    paddingVertical: 8,
    paddingHorizontal: 14,
    opacity: 0.8,
  },
  promptChipText: {
    fontFamily: theme.font.medium,
    fontSize: 13,
    color: theme.ink,
  },

  // Input row
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  inputField: {
    flex: 1,
    backgroundColor: theme.cream,
    borderRadius: theme.radius.pill,
    paddingVertical: 14,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  inputText: {
    fontFamily: theme.font.regular,
    fontSize: 15,
    color: theme.ink,
    padding: 0,
    margin: 0,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    opacity: 0.7,
  },

  // Bottom clearance for absolute BottomNav
  bottomPad: {
    height: 120,
  },
})
