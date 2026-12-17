import { describe, expect, it } from 'vitest'
import type { POItemInput } from '../types/import'
import { drugChoices, filledRows, invalidRows } from './importForm'

const row = (over: Partial<POItemInput> = {}): POItemInput => ({
  drug_id: 'd1', drug_name: 'Para', lot_number: 'L1', expiry_date: '2027-01-01', qty: '10', cost_price: '2', sell_price: '', ...over,
})
const blank = row({ drug_id: '', drug_name: '', lot_number: '', expiry_date: '', qty: '', cost_price: '' })

describe('invalidRows', () => {
  it('names a row whose drug matched nothing instead of dropping it from the draft', () => {
    expect(invalidRows([row(), row({ drug_id: '', drug_name: 'Parra' })], 'draft')).toEqual([1])
  })

  it('lets a draft leave lot, expiry and cost for later, and confirming needs them', () => {
    const partial = row({ lot_number: '', expiry_date: '', cost_price: '' })
    expect(invalidRows([partial], 'draft')).toEqual([])
    expect(invalidRows([partial], 'confirm')).toEqual([0])
  })

  it('refuses a quantity that is not a whole number above zero', () => {
    for (const qty of ['', '0', '-1', '1.5']) expect(invalidRows([row({ qty })], 'draft')).toEqual([0])
  })

  it('refuses negative prices', () => {
    expect(invalidRows([row({ cost_price: '-1' }), row({ sell_price: '-1' })], 'draft')).toEqual([0, 1])
  })

  it('skips rows nothing was typed in', () => {
    expect(invalidRows([row(), blank], 'confirm')).toEqual([])
    expect(filledRows([row(), blank])).toHaveLength(1)
  })
})

describe('drugChoices', () => {
  const drug = (id: string, name: string, strength = '', barcode = '') => ({ id, name, strength, barcode })

  it('offers a drug by its name', () => {
    expect([...drugChoices([drug('a', 'Para')]).keys()]).toEqual(['Para'])
  })

  it('tells drugs that share a name apart, so neither is picked silently', () => {
    const choices = drugChoices([drug('a', 'Para', '500 mg'), drug('b', 'Para', '325 mg'), drug('c', 'Amox')])
    expect(choices.get('Para')).toBeUndefined()
    expect(choices.get('Para (325 mg)')?.id).toBe('b')
    expect(choices.get('Amox')?.id).toBe('c')
  })

  it('never lets a made-up label hide a drug really named that', () => {
    const choices = drugChoices([drug('a', 'Para', '500 mg'), drug('b', 'Para', '325 mg'), drug('c', 'Para (500 mg)')])
    expect([...choices.values()].map(d => d.id).sort()).toEqual(['a', 'b', 'c'])
    expect(choices.get('Para (500 mg)')).toBeUndefined()
  })

  it('still keeps both when the strength is the same too', () => {
    const choices = drugChoices([drug('a', 'Para', '500 mg', '111'), drug('b', 'Para', '500 mg', '222')])
    expect([...choices.values()].map(d => d.id).sort()).toEqual(['a', 'b'])
  })
})
