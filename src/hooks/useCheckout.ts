import { useCallback, useRef } from 'react'
import { useCart } from '../context/CartContext'
import { useDrugs } from './useDrugs'
import { stockCatchUp } from '../lib/checkout'
import { SaleAttempt, submitSale, type Submitted } from '../lib/pendingSales'
import type { CartItem, SaleInput, SaleResponse } from '../types/sale'

/** The bill being sold: its tab and its lines. */
export interface SoldCart {
  slot: number
  items: CartItem[]
}

/**
 * Submits the cart's sale the one way every checkout path shares (the plain
 * sale and the KY sale): one request id per sale across retries, then the
 * drug list catches up (server stock when confirmed, an estimate when kept
 * pending) and the sold bill leaves its tab, whichever tab is open by then.
 * A refusal is thrown and the cart kept; the drug list is read again, since a
 * changed price or unit is a reason to be refused.
 */
export function useCheckout() {
  const { drugs, stockChanged } = useDrugs()
  const { settleSold } = useCart()
  const attempt = useRef(new SaleAttempt())

  const submit = useCallback(async (input: SaleInput, cart: SoldCart): Promise<SaleResponse> => {
    let submitted: Submitted
    try {
      submitted = await submitSale(attempt.current.intent(input))
    } catch (e) {
      stockChanged()
      throw e
    }
    attempt.current.done()
    const catchUp = stockCatchUp(submitted, input.items, drugs)
    stockChanged(catchUp.kind === 'patch' ? catchUp.updates : undefined)
    settleSold(cart.slot, cart.items)
    return submitted.status === 'confirmed' ? submitted.sale : submitted.receipt
  }, [drugs, stockChanged, settleSold])

  return { submit }
}
