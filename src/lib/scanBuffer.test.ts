import { describe, expect, it } from 'vitest'
import { scanKey } from './scanBuffer'

const type = (text: string) => [...text].reduce((buffer, key) => scanKey(buffer, key).buffer, '')

describe('scanKey', () => {
  it('ends a barcode on Enter and takes that Enter, so it cannot click the focused button', () => {
    expect(scanKey(type('8850123'), 'Enter')).toEqual({ buffer: '', scanned: '8850123' })
  })

  it('leaves a plain Enter, or one after too few characters, to the page', () => {
    expect(scanKey('', 'Enter')).toEqual({ buffer: '', scanned: null })
    expect(scanKey('12', 'Enter')).toEqual({ buffer: '', scanned: null })
  })

  it('ignores keys that type nothing', () => {
    expect(scanKey('88', 'Shift')).toEqual({ buffer: '88', scanned: null })
  })
})
