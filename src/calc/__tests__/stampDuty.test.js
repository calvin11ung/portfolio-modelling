import { describe, it, expect } from 'vitest'
import { calcStampDuty } from '../stampDuty.js'

describe('calcStampDuty', () => {
  it('returns 0 for zero price', () => {
    expect(calcStampDuty('NSW', 0)).toBe(0)
  })

  it('returns 0 for unknown state', () => {
    expect(calcStampDuty('XX', 500000)).toBe(0)
  })

  describe('NSW', () => {
    it('calculates correctly at $500,000', () => {
      // $500,000: 10909 + (500000 - 364000) * 0.045 = 10909 + 6120 = 17029
      expect(calcStampDuty('NSW', 500000)).toBeCloseTo(17029, 0)
    })

    it('calculates correctly at $900,000', () => {
      // $900,000: 10909 + (900000 - 364000) * 0.045 = 10909 + 24120 = 35029
      expect(calcStampDuty('NSW', 900000)).toBeCloseTo(35029, 0)
    })

    it('calculates correctly at $1,500,000 (55% bracket)', () => {
      // $1,500,000: 49069 + (1500000 - 1212000) * 0.055 = 49069 + 15840 = 64909
      expect(calcStampDuty('NSW', 1500000)).toBeCloseTo(64909, 0)
    })
  })

  describe('VIC', () => {
    it('calculates correctly at $600,000', () => {
      // $600,000: in ≤960,000 bracket: 2870 + (600000 - 130000) * 0.06 = 2870 + 28200 = 31070
      expect(calcStampDuty('VIC', 600000)).toBeCloseTo(31070, 0)
    })

    it('calculates at $1,000,000 (flat 5.5%)', () => {
      // $1,000,000: price * 0.055 = 55000
      expect(calcStampDuty('VIC', 1000000)).toBeCloseTo(55000, 0)
    })
  })

  describe('QLD', () => {
    it('calculates correctly at $500,000', () => {
      // $500,000: 1050 + (500000 - 75000) * 0.035 = 1050 + 14875 = 15925
      expect(calcStampDuty('QLD', 500000)).toBeCloseTo(15925, 0)
    })
  })

  describe('NT', () => {
    it('uses quadratic formula for prices up to $525,000', () => {
      const price = 400000
      const v = price / 1000
      const expected = 0.06571441 * v * v + 15 * v
      expect(calcStampDuty('NT', price)).toBeCloseTo(expected, 5)
    })
  })
})
