import { describe, it, expect } from 'vitest'
import { calcIncomeTax, calcMedicareLevy, totalTax } from '../tax.js'

describe('calcIncomeTax', () => {
  it('returns 0 for zero income', () => {
    expect(calcIncomeTax(0)).toBe(0)
  })

  it('returns 0 for income in the tax-free threshold', () => {
    expect(calcIncomeTax(18200)).toBe(0)
  })

  it('calculates correctly in the 16% bracket', () => {
    // $30,000: base 0 + (30000 - 18200) * 0.16 = 11800 * 0.16 = 1888
    expect(calcIncomeTax(30000)).toBeCloseTo(1888, 0)
  })

  it('calculates correctly in the 30% bracket', () => {
    // $80,000: base 4288 + (80000 - 45000) * 0.30 = 4288 + 10500 = 14788
    expect(calcIncomeTax(80000)).toBeCloseTo(14788, 0)
  })

  it('calculates correctly in the 37% bracket', () => {
    // $150,000: base 31288 + (150000 - 135000) * 0.37 = 31288 + 5550 = 36838
    expect(calcIncomeTax(150000)).toBeCloseTo(36838, 0)
  })

  it('calculates correctly in the 45% bracket', () => {
    // $200,000: base 51638 + (200000 - 190000) * 0.45 = 51638 + 4500 = 56138
    expect(calcIncomeTax(200000)).toBeCloseTo(56138, 0)
  })
})

describe('calcMedicareLevy', () => {
  it('returns 0 below threshold', () => {
    expect(calcMedicareLevy(27222)).toBe(0)
  })

  it('applies phase-in between thresholds', () => {
    // $30,000: (30000 - 27222) * 0.10 = 2778 * 0.10 = 277.8
    expect(calcMedicareLevy(30000)).toBeCloseTo(277.8, 0)
  })

  it('applies flat 2% above phase-in', () => {
    expect(calcMedicareLevy(100000)).toBeCloseTo(2000, 0)
    expect(calcMedicareLevy(150000)).toBeCloseTo(3000, 0)
  })
})

describe('totalTax', () => {
  it('combines income tax and medicare levy', () => {
    const income = 150000
    const expected = calcIncomeTax(income) + calcMedicareLevy(income)
    expect(totalTax(income)).toBeCloseTo(expected, 5)
  })
})
