import { round2 } from './money'

/** A typed stock count: a whole number of zero or more, or null when it is not one. */
export function parseCount(text: string): number | null {
  return /^\d+$/.test(text.trim()) ? Number(text) : null
}

/** A typed stock change; zero while the text is not a whole number yet ("-"). */
export function parseDelta(text: string): number {
  return /^[+-]?\d+$/.test(text.trim()) ? Number(text) : 0
}

/** Counted cash less expected cash to the satang; null until an amount is entered. */
export function cashDifference(counted: string, expected: number): number | null {
  const amount = parseFloat(counted)
  return Number.isFinite(amount) ? round2(amount - expected) + 0 : null // + 0 turns -0 into 0
}
