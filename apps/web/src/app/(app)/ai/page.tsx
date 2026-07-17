import { colors } from '@expense-tally/tokens'
import { Icon } from '@/components/ui/icon'
import { PreviewBanner } from '@/components/preview-banner'

/**
 * AI Assistant page — a non-live, aspirational chat-shell preview.
 * Composes the "Ask Sundae AI" visual language (black card, lime bot icon,
 * lime CTA) into a chat interface with mock exchanges, suggested prompts,
 * and a no-op input field. Uses token colors only; no backend/model call.
 */

// ---------------------------------------------------------------------------
// Mock data: conversation exchanges
// ---------------------------------------------------------------------------
const MOCK_CONVERSATIONS = [
  {
    id: '1',
    role: 'user',
    content: 'How much did I spend on groceries this month?',
  },
  {
    id: '2',
    role: 'assistant',
    content:
      "You've spent $287.50 on groceries this month across 12 transactions at stores like Whole Foods, Trader Joe's, and Safeway. That's about 23% of your total spending, which is consistent with your budget.",
  },
  {
    id: '3',
    role: 'user',
    content: 'What are my top spending categories?',
  },
  {
    id: '4',
    role: 'assistant',
    content:
      'Your top spending categories this month are: 1) Groceries ($287.50), 2) Entertainment ($156.20), and 3) Transportation ($89.30). Would you like tips on how to optimize spending in any of these categories?',
  },
]

// Mock suggested prompts
const MOCK_PROMPTS = [
  'How much did I spend on groceries?',
  'What are my top categories?',
  'Can you suggest budgets?',
  'Show me spending trends',
]

// ---------------------------------------------------------------------------
// Chat bubble components
// ---------------------------------------------------------------------------
function UserBubble({ content }: { content: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
      <div
        style={{
          background: colors.lime,
          color: colors.black,
          borderRadius: 18,
          padding: '12px 16px',
          maxWidth: '70%',
          fontSize: 14,
          lineHeight: 1.5,
        }}
      >
        {content}
      </div>
    </div>
  )
}

function AssistantBubble({ content }: { content: string }) {
  return (
    <div style={{ display: 'flex', gap: 12, marginBottom: 14, alignItems: 'flex-start' }}>
      {/* Bot avatar with lime-tinted circle (matching AI card) */}
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: '50%',
          background: colors.limeA15,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <span style={{ color: colors.lime, display: 'flex' }}>
          <Icon name="bot" size={18} />
        </span>
      </div>
      <div
        style={{
          background: colors.cream,
          color: colors.black,
          borderRadius: 18,
          padding: '12px 16px',
          maxWidth: '70%',
          fontSize: 14,
          lineHeight: 1.5,
        }}
      >
        {content}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------
export default function AIAssistantPage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', padding: '26px 30px 30px', flex: 1 }}>
      {/* Header: title + preview banner */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
        <h1 style={{ fontSize: 26, fontWeight: 600, letterSpacing: '-0.02em', flex: 1, margin: 0 }}>
          AI Assistant
        </h1>
        <PreviewBanner />
      </div>

      {/* Main chat container */}
      <div
        style={{
          background: colors.white,
          borderRadius: 24,
          border: `1px solid ${colors.border}`,
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
        }}
      >
        {/* Conversation area */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Greeting / intro message */}
          <div style={{ marginBottom: 24 }}>
            <div
              style={{
                display: 'flex',
                gap: 12,
                alignItems: 'flex-start',
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: '50%',
                  background: colors.black,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <span style={{ color: colors.lime, display: 'flex' }}>
                  <Icon name="bot" size={20} />
                </span>
              </div>
              <div
                style={{
                  background: colors.black,
                  color: colors.white,
                  borderRadius: 18,
                  padding: '16px',
                  maxWidth: '70%',
                  fontSize: 14,
                  lineHeight: 1.5,
                }}
              >
                <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>
                  Ask Sundae AI
                </div>
                <div style={{ color: colors.darkCardMuted }}>
                  Get AI-powered tips to cut overspending and optimize your budget. Ask me anything
                  about your expenses!
                </div>
              </div>
            </div>
          </div>

          {/* Mock conversation exchanges */}
          {MOCK_CONVERSATIONS.map((msg) =>
            msg.role === 'user' ? (
              <UserBubble key={msg.id} content={msg.content} />
            ) : (
              <AssistantBubble key={msg.id} content={msg.content} />
            )
          )}
        </div>

        {/* Divider */}
        <div style={{ borderTop: `1px solid ${colors.divider}` }} />

        {/* Suggested prompts row */}
        <div
          style={{
            display: 'flex',
            gap: 10,
            padding: '16px 24px',
            overflowX: 'auto',
            flexWrap: 'wrap',
          }}
        >
          {MOCK_PROMPTS.map((prompt, idx) => (
            <button
              key={idx}
              style={{
                background: colors.cream,
                color: colors.black,
                border: 'none',
                borderRadius: 9999,
                padding: '8px 14px',
                fontSize: 13,
                fontWeight: 500,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
              title="No-op preview — not functional"
              disabled
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Divider */}
        <div style={{ borderTop: `1px solid ${colors.divider}` }} />

        {/* Input row: field + send button */}
        <div
          style={{
            display: 'flex',
            gap: 12,
            padding: '16px 24px',
            alignItems: 'center',
          }}
        >
          <input
            type="text"
            placeholder="Ask Sundae AI..."
            disabled
            style={{
              flex: 1,
              background: colors.cream,
              border: 'none',
              borderRadius: 16,
              padding: '12px 16px',
              fontSize: 14,
              color: colors.black,
              outline: 'none',
              cursor: 'not-allowed',
            }}
            title="No-op preview — not functional"
          />
          <button
            disabled
            style={{
              background: colors.lime,
              color: colors.black,
              border: 'none',
              borderRadius: '50%',
              width: 40,
              height: 40,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'not-allowed',
              flexShrink: 0,
            }}
            title="No-op preview — not functional"
          >
            <Icon name="arrow-up-right" size={18} />
          </button>
        </div>
      </div>
    </div>
  )
}
