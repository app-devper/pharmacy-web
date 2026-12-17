import { afterEach, describe, expect, it } from 'vitest'
import { setAppTimezone } from './date'
import { fmtDate } from './formatters'

afterEach(() => setAppTimezone('Asia/Bangkok'))

describe('fmtDate', () => {
  it('shows the shop day of a midnight pharmacy-api answers in UTC', () => {
    expect(fmtDate('2026-12-16T17:00:00Z')).toBe('2026-12-17')
  })

  it('follows the shop timezone', () => {
    setAppTimezone('UTC')
    expect(fmtDate('2026-12-16T17:00:00Z')).toBe('2026-12-16')
  })

  it('keeps a plain day as it is and shows a dash for nothing or nonsense', () => {
    expect(fmtDate('2026-12-17')).toBe('2026-12-17')
    expect(fmtDate(null)).toBe('—')
    expect(fmtDate('???')).toBe('—')
  })
})
