'use server'

import { colors } from '@expense-tally/tokens'
import { Icon } from '@/components/ui/icon'
import { Button } from '@/components/ui/button'
import { PreviewBanner } from '@/components/preview-banner'

// ---------------------------------------------------------------------------
// Mock data — all display-only (no real payment methods stored)
// ---------------------------------------------------------------------------

const MOCK_ACCOUNTS = [
  {
    id: 'acc-debit-1',
    type: 'debit-credit',
    title: 'Debit/Credit Card',
    subtitle: 'Add debit or credit card to track expense.',
    icon: 'credit-card',
    selected: true,
  },
  {
    id: 'acc-bank-1',
    type: 'bank',
    title: 'Bank Account',
    subtitle: 'Add your bank account to track online expense.',
    icon: 'landmark',
    selected: false,
  },
]

const MOCK_SAVED_CARDS = [
  {
    id: 'card-mc-1',
    brand: 'mastercard',
    title: 'Mastercard',
    maskNumber: '12** **** ** ****** **65',
    selected: true,
  },
  {
    id: 'card-visa-1',
    brand: 'visa',
    title: 'Visa Card',
    maskNumber: '12** **** ** ****** **65',
    selected: false,
  },
]

// ---------------------------------------------------------------------------
// Radio dot component (selected/idle affordance)
// ---------------------------------------------------------------------------
function RadioDot({ selected }: { selected: boolean }) {
  if (selected) {
    // Selected: filled border (lime, 6px) with dark inner
    return (
      <div
        style={{
          width: 22,
          height: 22,
          borderRadius: '50%',
          border: `6px solid ${colors.lime}`,
          background: colors.black,
          flexShrink: 0,
        }}
      />
    )
  }
  // Idle: hollow border (gray, 1.5px)
  return (
    <div
      style={{
        width: 22,
        height: 22,
        borderRadius: '50%',
        border: `1.5px solid ${colors.radioIdle}`,
        flexShrink: 0,
      }}
    />
  )
}

// ---------------------------------------------------------------------------
// Account selector card (source lines 353–361)
// ---------------------------------------------------------------------------
function AccountCard({
  account,
}: {
  account: (typeof MOCK_ACCOUNTS)[0]
}) {
  const isSelected = account.selected
  const bgColor = isSelected ? colors.black : colors.cream
  const titleColor = isSelected ? colors.white : colors.black
  const subtitleColor = isSelected ? colors.darkCardMuted : colors.muted
  const iconBg = isSelected ? colors.limeA15 : colors.powderBlue
  const iconColor = isSelected ? colors.lime : colors.black

  return (
    <div
      style={{
        background: bgColor,
        borderRadius: 22,
        padding: '18px 20px',
        display: 'flex',
        alignItems: 'center',
        gap: 16,
      }}
    >
      {/* Icon circle */}
      <div
        style={{
          width: 46,
          height: 46,
          borderRadius: '50%',
          background: iconBg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <span style={{ color: iconColor, display: 'flex' }}>
          <Icon name={account.icon as any} size={22} />
        </span>
      </div>

      {/* Title + subtitle */}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 16, fontWeight: 600, color: titleColor }}>
          {account.title}
        </div>
        <div style={{ fontSize: 13, color: subtitleColor, marginTop: 2 }}>
          {account.subtitle}
        </div>
      </div>

      {/* Radio dot */}
      <RadioDot selected={isSelected} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Saved card row (source lines 368–375)
// ---------------------------------------------------------------------------
function SavedCardRow({
  card,
}: {
  card: (typeof MOCK_SAVED_CARDS)[0]
}) {
  const isSelected = card.selected
  const bgColor = isSelected ? colors.black : colors.cream
  const titleColor = isSelected ? colors.white : colors.black
  const subtitleColor = isSelected ? colors.darkCardMuted : colors.muted

  return (
    <div
      style={{
        background: bgColor,
        borderRadius: 22,
        padding: '16px 20px',
        display: 'flex',
        alignItems: 'center',
        gap: 16,
      }}
    >
      {/* Card mark tile */}
      {card.brand === 'mastercard' ? (
        <div
          style={{
            width: 46,
            height: 34,
            borderRadius: 8,
            background: colors.cream,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            gap: 2,
          }}
        >
          {/* Dual circles: red + orange (overlapped) */}
          <span
            style={{
              width: 15,
              height: 15,
              borderRadius: '50%',
              background: colors.mastercardRed,
            }}
          />
          <span
            style={{
              width: 15,
              height: 15,
              borderRadius: '50%',
              background: colors.mastercardOrange,
              marginLeft: -6,
            }}
          />
        </div>
      ) : (
        // Visa: white tile with italic "VISA" text
        <div
          style={{
            width: 46,
            height: 34,
            borderRadius: 8,
            background: colors.white,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            fontSize: 12,
            fontWeight: 700,
            fontStyle: 'italic',
            color: colors.visaBlue,
          }}
        >
          VISA
        </div>
      )}

      {/* Title + masked number */}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 16, fontWeight: 600, color: titleColor }}>
          {card.title}
        </div>
        <div
          style={{
            fontSize: 13,
            color: subtitleColor,
            marginTop: 2,
            letterSpacing: '1px',
          }}
        >
          {card.maskNumber}
        </div>
      </div>

      {/* Radio dot */}
      <RadioDot selected={isSelected} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default async function CardsPage() {
  return (
    <div style={{ display: 'flex', gap: 22, padding: '26px 30px 30px', flex: 1 }}>
      <div
        style={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 22,
        }}
      >
        {/* Header: "Cards" + PreviewBanner */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <h1
            style={{
              fontSize: 26,
              fontWeight: 600,
              letterSpacing: '-0.02em',
              margin: 0,
              flex: 1,
            }}
          >
            Cards
          </h1>
          <PreviewBanner />
        </div>

        {/* Account selector group (source 351–363) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {MOCK_ACCOUNTS.map((account) => (
            <AccountCard key={account.id} account={account} />
          ))}
        </div>

        {/* Saved cards list (source 365–377) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {MOCK_SAVED_CARDS.map((card) => (
            <SavedCardRow key={card.id} card={card} />
          ))}
        </div>

        {/* Add Another Card button (full-width secondary) */}
        <Button
          variant="secondary"
          style={{
            width: '100%',
            textAlign: 'center',
            borderRadius: 9999,
            padding: '16px 24px',
          }}
        >
          Add Another Card
        </Button>

        {/* Display-only disclaimer note */}
        <div
          style={{
            fontSize: 12,
            color: colors.muted,
            textAlign: 'center',
            marginTop: 8,
            lineHeight: 1.5,
          }}
        >
          This is a display-only preview. Our product does not store your card
          numbers or banking details.
        </div>
      </div>
    </div>
  )
}
