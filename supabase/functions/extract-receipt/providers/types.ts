export type Confident<T> = { value: T; confidence: number }

// Mirrors packages/core/src/extraction.ts (extractedFieldsSchema) — keep in lockstep.
export type ExtractedFields = {
  merchant?: Confident<string>
  date?: Confident<string>
  total_minor?: Confident<number>
  tax_minor?: Confident<number>
  currency?: Confident<string>
  line_items?: Array<{ description: string; amount_minor: number }>
}

export interface ExtractionProvider {
  readonly name: string
  extract(bytes: Uint8Array, mime: string): Promise<{ fields: ExtractedFields; raw: unknown }>
}

export const CONFIDENCE_THRESHOLD = 0.7 // mirrors packages/core/src/extraction.ts

export function needsReview(fields: ExtractedFields): boolean {
  return (['merchant', 'total_minor', 'date'] as const).some((key) => {
    const f = fields[key]
    return !f || f.confidence < CONFIDENCE_THRESHOLD
  })
}
