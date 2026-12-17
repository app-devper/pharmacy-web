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

/** Ways to name a drug, plainest first; the last is always its own. */
function labelsFor(d: NamedDrug): string[] {
  const named = d.strength ? `${d.name} (${d.strength})` : d.name
  return [...new Set([d.name, named, ...(d.barcode ? [`${named} [${d.barcode}]`] : []), `${named} [${d.id}]`])]
}

/**
 * What the drug field offers, by label: the plainest name no other drug could
 * also go by. A shared name on its own matches nothing.
 */
export function drugChoices<D extends NamedDrug>(drugs: D[]): Map<string, D> {
  const uses = new Map<string, number>()
  for (const label of drugs.flatMap(labelsFor)) uses.set(label, (uses.get(label) ?? 0) + 1)
  return new Map(drugs.map(d => {
    const labels = labelsFor(d)
    return [labels.find(l => uses.get(l) === 1) ?? labels[labels.length - 1], d]
  }))
}
