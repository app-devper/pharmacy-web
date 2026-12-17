import { describe, expect, it } from 'vitest'
import { refundFor } from './refund'

const item = (id: string, price: number, returned_qty = 0) => ({ id, price, returned_qty })

describe('refundFor', () => {
  it('refunds the price of each unit when the bill had no discount', () => {
    expect(refundFor({ total: 100, discount: 0 }, [item('a', 10)], { a: 3 }, 0)).toBe(30)
  })

  it("takes off each unit's share of the bill discount", () => {
    expect(refundFor({ total: 90, discount: 10 }, [item('a', 10)], { a: 3 }, 0)).toBe(27)
  })

  it('settles against what the line already returned, so the parts add up to the whole', () => {
    const sale = { total: 10, discount: 0 }
    const price = 3.335
    const first = refundFor(sale, [item('a', price)], { a: 1 }, 0)
    const rest = refundFor(sale, [item('a', price, 1)], { a: 2 }, first)
    expect(Math.round((first + rest) * 100) / 100).toBe(10)
  })

  it('never refunds more than the sale still has to give back', () => {
    expect(refundFor({ total: 50, discount: 0 }, [item('a', 10)], { a: 5 }, 20)).toBe(30)
  })

  it('is zero for free lines', () => {
    expect(refundFor({ total: 0, discount: 0 }, [item('a', 0)], { a: 1 }, 0)).toBe(0)
  })
})
