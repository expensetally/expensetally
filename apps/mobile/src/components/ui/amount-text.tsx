/**
 * AmountText — renders monetary text with every currency symbol ($, €, £, US$, …)
 * in the Thin face (Urbanist 100) at HALF the size of the digits, superscript-
 * aligned (the small symbol sits at the top of the digits).
 *
 * Design-system rules:
 *  - A currency symbol that immediately precedes a number → thin + half-size +
 *    top-aligned (superscript).
 *  - The symbol + its number (and any leading sign) form ONE unbreakable unit:
 *    the "$" and its amount are NEVER split across two lines. Wrapping is only
 *    allowed *around* a unit (e.g. before " / mo" or " of ").
 *  - A sign (- or −) stays full-size with the digits.
 *  - Strings with no currency symbol ("156", "30%", "Budget", "Q4") render as a
 *    plain Text, unchanged.
 *  - Handles multiple amounts in one string ("$12 of $50").
 *
 * Usage: drop-in for a value/label <Text>. Pass the same text style you'd give the
 * number; each symbol derives its size (0.5×) and thin family from it.
 *
 *   <AmountText style={styles.value}>{formattedAmount}</AmountText>
 */

import { View, Text, StyleSheet } from 'react-native'
import type { StyleProp, TextStyle } from 'react-native'
import { theme } from '../../lib/theme'

interface AmountTextProps {
  children: string
  /** Text style for the digits; each symbol inherits it (thin family, half size). */
  style?: StyleProp<TextStyle>
  numberOfLines?: number
}

// Currency symbols we treat as "money". A symbol run (e.g. "US$") must END in one
// of these to qualify — this keeps titles like "Q4" or "Level3" from matching.
const CURRENCY = new Set([
  '$', '€', '£', '¥', '₹', '¢', '₩', '₪', '₫', '₴', '₦', '₱', '₡', '₲', '﷼',
])

const isDigit = (c: string) => c >= '0' && c <= '9'
const isSpace = (c: string) => c === ' ' || c === '\t' || c === ' '
const isSign = (c: string) => c === '-' || c === '−' || c === '+'
const isNumberChar = (c: string) => isDigit(c) || c === '.' || c === ','

type Money = { kind: 'money'; sign: string; symbol: string; number: string }
type Plain = { kind: 'text'; s: string }
type Item = Money | Plain

/**
 * Match a money unit — optional sign, a currency-symbol run ending in a known
 * currency glyph, then its numeric run — starting at `i`. Returns null if there
 * isn't one here. `end` is the index just past the unit.
 */
function matchMoneyAt(raw: string, i: number): (Money & { end: number }) | null {
  let j = i
  let sign = ''
  if (isSign(raw[j])) {
    sign = raw[j]
    j++
  }
  const symStart = j
  while (j < raw.length && !isDigit(raw[j]) && !isSpace(raw[j]) && !isSign(raw[j])) j++
  const symbol = raw.slice(symStart, j)
  if (!symbol || !CURRENCY.has(raw[j - 1])) return null
  if (j >= raw.length || !isDigit(raw[j])) return null
  let k = j
  while (k < raw.length && isNumberChar(raw[k])) k++
  return { kind: 'money', sign, symbol, number: raw.slice(j, k), end: k }
}

function tokenize(raw: string): Item[] {
  const items: Item[] = []
  let buf = ''
  const flush = () => {
    if (buf) items.push({ kind: 'text', s: buf })
    buf = ''
  }
  let i = 0
  while (i < raw.length) {
    // A money unit may start at the very start, after whitespace, or after a sign.
    const prev = raw[i - 1]
    const atBoundary = i === 0 || isSpace(prev)
    if (atBoundary) {
      const m = matchMoneyAt(raw, i)
      if (m) {
        flush()
        const { end, ...money } = m
        items.push(money)
        i = end
        continue
      }
    }
    buf += raw[i]
    i++
  }
  flush()
  return items
}

export function AmountText({ children, style, numberOfLines }: AmountTextProps) {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle
  const size = typeof flat.fontSize === 'number' ? flat.fontSize : 16
  const symbolSize = size / 2

  const items = tokenize(children)

  // No currency symbol — keep it a plain Text (no layout change).
  if (!items.some((it) => it.kind === 'money')) {
    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {children}
      </Text>
    )
  }

  return (
    // Outer row wraps only BETWEEN items; each money unit is its own non-wrapping
    // sub-row, so a "$" and its amount are never split across lines.
    <View style={styles.row}>
      {items.map((it, idx) =>
        it.kind === 'text' ? (
          <Text key={idx} style={style} numberOfLines={numberOfLines}>
            {it.s}
          </Text>
        ) : (
          <View key={idx} style={styles.unit}>
            {it.sign ? <Text style={style}>{it.sign}</Text> : null}
            <Text style={[style, { fontFamily: theme.font.thin, fontSize: symbolSize }]}>
              {it.symbol}
            </Text>
            <Text style={style} numberOfLines={numberOfLines}>
              {it.number}
            </Text>
          </View>
        )
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
  },
  // A single money unit: sign + superscript symbol + number, never wrapping.
  unit: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
})
