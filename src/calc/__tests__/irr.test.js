import { describe, it, expect } from 'vitest'
import { calcIRR } from '../irr.js'

describe('calcIRR', () => {
  it('returns ~10% IRR for a simple known cash flow', () => {
    // Invest 100, get back 110 after 1 year → 10% IRR
    const cashFlows = [-100, 110]
    expect(calcIRR(cashFlows)).toBeCloseTo(0.10, 5)
  })

  it('returns ~0% IRR when you get back exactly what you put in', () => {
    const cashFlows = [-100, 100]
    expect(calcIRR(cashFlows)).toBeCloseTo(0.0, 4)
  })

  it('handles a multi-year cash flow', () => {
    // Invest 1000, get 100/yr for 4 years then get back 1000 in year 5 → exactly 10% IRR
    const cashFlows = [-1000, 100, 100, 100, 100, 1100]
    expect(calcIRR(cashFlows)).toBeCloseTo(0.10, 5)
  })

  it('returns a finite number for well-formed cash flows', () => {
    // Invest 100, receive 10/yr for 5 years then sell for 80 — valid IRR exists
    const cashFlows = [-100, 10, 10, 10, 10, 90]
    const irr = calcIRR(cashFlows)
    expect(isFinite(irr)).toBe(true)
  })

  it('handles negative-gearing scenario: upfront out, small returns, big sale', () => {
    // Invest 200k upfront, -10k/yr for 10 years, sell for 500k
    const cashFlows = [-200000, -10000, -10000, -10000, -10000, -10000, -10000, -10000, -10000, -10000, 490000]
    const irr = calcIRR(cashFlows)
    expect(irr).toBeGreaterThan(0)
    expect(irr).toBeLessThan(0.20)
  })
})
