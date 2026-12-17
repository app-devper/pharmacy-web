import type { Sale, SaleItem } from '../types/sale'
import { round2 } from './money'

/**
 * The refund pharmacy-api will record for a return (sales/return.go): each
 * line gives back its share of the bill after the bill discount, settled
 * against what the line already returned, and never more than the sale still
 * has to give back.
 */
export function refundFor(
  sale: Pick<Sale, 'total' | 'discount'>,
  items: Pick<SaleItem, 'id' | 'price' | 'returned_qty'>[],
  returning: Record<string, number>,
  alreadyRefunded: number,
): number {
  const gross = sale.total + sale.discount
  const share = gross > 0 ? sale.total / gross : 1
  const refund = items.reduce((sum, i) => {
    const before = i.returned_qty ?? 0
    const after = before + (returning[i.id] ?? 0)
    return sum + round2(round2(after * i.price * share) - round2(before * i.price * share))
  }, 0)
  return Math.min(round2(refund), Math.max(round2(sale.total - alreadyRefunded), 0))
}
