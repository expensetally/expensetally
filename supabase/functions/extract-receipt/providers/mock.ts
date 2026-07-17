import type { ExtractionProvider } from './types.ts'

// Deterministic low-confidence output: exercises the full pipeline and always
// lands in needs_review, which is exactly right while no real provider is wired.
export const mockProvider: ExtractionProvider = {
  name: 'mock',
  extract(bytes, mime) {
    return Promise.resolve({
      fields: {
        merchant: { value: 'Unknown merchant', confidence: 0.2 },
        date: { value: new Date().toISOString().slice(0, 10), confidence: 0.2 },
        total_minor: { value: 0, confidence: 0.1 },
        currency: { value: 'USD', confidence: 0.5 },
      },
      raw: { provider: 'mock', bytes: bytes.length, mime },
    })
  },
}
