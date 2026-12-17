import type { Drug } from '../types/drug'
import type { POItemInput } from '../types/import'

/** Goods receipt form rules; pharmacy-api (receiving) checks the same ones. */

const isFilled = (r: POItemInput) => Object.values(r).some(v => v.trim() !== '')

/** The rows something was typed in; an untouched row is not part of the receipt. */
export function filledRows(rows: POItemInput[]): POItemInput[] {
  return rows.filter(isFilled)
}

const isAmount = (s: string) => Number.isFinite(parseFloat(s)) && parseFloat(s) >= 0

function isValid(r: POItemInput, step: 'draft' | 'confirm'): boolean {
  const drafted = !!r.drug_id && /^\d+$/.test(r.qty.trim()) && Number(r.qty) > 0 &&
    (!r.cost_price || isAmount(r.cost_price)) && (!r.sell_price || isAmount(r.sell_price))
  if (step === 'draft') return drafted
  return drafted && !!r.lot_number.trim() && !!r.expiry_date && isAmount(r.cost_price)
}

/**
 * Indexes of filled rows that cannot be saved. A draft may leave lot, expiry
 * and cost for later; a row whose drug matched nothing is always invalid,
 * never silently left out.
 */
export function invalidRows(rows: POItemInput[], step: 'draft' | 'confirm'): number[] {
  return rows.flatMap((r, i) => isFilled(r) && !isValid(r, step) ? [i] : [])
}

type NamedDrug = Pick<Drug, 'id' | 'name' | 'strength' | 'barcode'>

/**
 * What the drug field offers, by label: the name, or for drugs sharing a name
 * the name with what tells them apart. A bare shared name matches nothing.
 */
export function drugChoices<D extends NamedDrug>(drugs: D[]): Map<string, D> {
  const count = (labels: string[]) => {
    const seen = new Map<string, number>()
    for (const l of labels) seen.set(l, (seen.get(l) ?? 0) + 1)
    return seen
  }
  const withStrength = (d: D) => d.strength ? `${d.name} (${d.strength})` : d.name
  const names = count(drugs.map(d => d.name))
  const strengths = count(drugs.map(withStrength))
  return new Map(drugs.map(d => {
    if (names.get(d.name) === 1) return [d.name, d]
    if (d.strength && strengths.get(withStrength(d)) === 1) return [withStrength(d), d]
    return [`${withStrength(d)} [${d.barcode || d.id.slice(-6)}]`, d]
  }))
}
