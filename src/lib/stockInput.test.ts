import { describe, expect, it } from 'vitest'
import { cashDifference, parseCount, parseDelta } from './stockInput'

describe('parseCount', () => {
  it('reads a whole number of zero or more', () => {
    expect(parseCount('0')).toBe(0)
    expect(parseCount('12')).toBe(12)
  })
  it('is null for anything else that was typed', () => {
    for (const s of ['1.5', '-2', 'x', ' ']) expect(parseCount(s)).toBeNull()
  })
})

describe('parseDelta', () => {
  it('reads a typed negative', () => expect(parseDelta('-5')).toBe(-5))
  it('is zero while there is no whole number yet', () => {
    for (const s of ['', '-', '1.5']) expect(parseDelta(s)).toBe(0)
  })
})

describe('cashDifference', () => {
  it('is exactly zero when the drawer matches to the satang', () => {
    expect(cashDifference('0.3', 0.1 + 0.2)).toBe(0)
  })
  it('is short below and over above', () => {
    expect(cashDifference('99.5', 100)).toBe(-0.5)
    expect(cashDifference('101', 100)).toBe(1)
  })
  it('is null until an amount is entered', () => expect(cashDifference('', 100)).toBeNull())
})
