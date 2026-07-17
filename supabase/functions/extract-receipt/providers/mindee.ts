import type { Confident, ExtractedFields, ExtractionProvider } from './types.ts'
import { decimalToMinor } from '../money.ts'

const ENDPOINT = 'https://api.mindee.net/v1/products/mindee/expense_receipts/v5/predict'

type MindeeField = { value?: unknown; confidence?: number } | undefined

function conf<T>(f: MindeeField, map: (v: unknown) => T | null): Confident<T> | undefined {
  if (!f || f.value == null) return undefined
  const value = map(f.value)
  if (value == null) return undefined
  return { value, confidence: typeof f.confidence === 'number' ? f.confidence : 0 }
}

export function makeMindeeProvider(apiKey: string): ExtractionProvider {
  return {
    name: 'mindee',
    async extract(bytes, mime) {
      const form = new FormData()
      form.append('document', new Blob([bytes], { type: mime }), 'receipt')
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Token ${apiKey}` },
        body: form,
      })
      if (!res.ok) {
        throw new Error(`extraction provider HTTP ${res.status}: ${await res.text()}`)
      }
      const raw = await res.json()
      // deno-lint-ignore no-explicit-any
      const p = (raw as any)?.document?.inference?.prediction ?? {}
      const currency = conf(
        p.locale ? { value: p.locale.currency, confidence: p.locale.confidence } : undefined,
        (v) => (typeof v === 'string' && /^[A-Za-z]{3}$/.test(v) ? v.toUpperCase() : null)
      )
      const cur = currency?.value ?? 'USD'
      const fields: ExtractedFields = {
        merchant: conf(p.supplier_name, (v) => (typeof v === 'string' ? v : null)),
        date: conf(p.date, (v) => (typeof v === 'string' ? v : null)),
        total_minor: conf(p.total_amount, (v) =>
          typeof v === 'number' ? decimalToMinor(v, cur) : null
        ),
        tax_minor: conf(p.total_tax, (v) =>
          typeof v === 'number' ? decimalToMinor(v, cur) : null
        ),
        currency,
        line_items: Array.isArray(p.line_items)
          ? p.line_items
              .filter((li: { description?: unknown; total_amount?: unknown }) =>
                typeof li?.description === 'string' && typeof li?.total_amount === 'number')
              .map((li: { description: string; total_amount: number }) => ({
                description: li.description,
                amount_minor: decimalToMinor(li.total_amount, cur),
              }))
          : undefined,
      }
      return { fields, raw }
    },
  }
}
