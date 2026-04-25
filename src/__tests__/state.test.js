import { beforeEach, describe, expect, it, vi } from 'vitest'
import { calcStampDuty } from '../calc/stampDuty.js'

function createStorage() {
  const store = new Map()
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null
    },
    setItem(key, value) {
      store.set(key, String(value))
    },
    removeItem(key) {
      store.delete(key)
    },
    clear() {
      store.clear()
    }
  }
}

describe('state property defaults', () => {
  beforeEach(() => {
    vi.resetModules()
    globalThis.localStorage = createStorage()
    let idCounter = 0
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: {
        randomUUID: vi.fn(() => `test-id-${++idCounter}`)
      }
    })
  })

  it('assigns computed stamp duty to a new buying property', async () => {
    const { addProperty } = await import('../state.js')

    const property = addProperty('Test property', 'buying')

    expect(property.inputs.stampDuty).toBe(Math.round(calcStampDuty('NSW', 900000)))
  })

  it('recomputes stamp duty when switching a property into buying mode', async () => {
    const { addProperty, getState, setPropertyMode, updatePropertyInputs } = await import('../state.js')

    const property = addProperty('Test property', 'owning')
    updatePropertyInputs(property.id, { state: 'VIC', interestRate: 7.1 })

    setPropertyMode(property.id, 'buying')

    const updated = getState().properties.at(-1)
    expect(updated.mode).toBe('buying')
    expect(updated.inputs.state).toBe('VIC')
    expect(updated.inputs.interestRate).toBe(7.1)
    expect(updated.inputs.purchasePrice).toBe(700000)
    expect(updated.inputs.stampDuty).toBe(Math.round(calcStampDuty('VIC', updated.inputs.purchasePrice)))
  })

  it('migrates legacy global inputs into household goal and people', async () => {
    localStorage.setItem('portfolioState', JSON.stringify({
      globalInputs: {
        salary: 175000,
        salaryGrowth: 4,
        livingExpenses: 60000,
        livingExpenseInflation: 3.5,
        cgtDiscount: 0.5,
        etfDistYield: 2,
        etfCapitalGrowth: 6
      },
      properties: [],
      activeId: null
    }))

    const { loadFromStorage, getState } = await import('../state.js')

    loadFromStorage()

    const state = getState()
    expect(state.people.find(person => person.id === 'you')?.salary).toBe(175000)
    expect(state.people.find(person => person.id === 'you')?.salaryGrowth).toBe(4)
    expect(state.householdGoal.livingExpenses).toBe(60000)
    expect(state.householdGoal.livingExpenseInflation).toBe(3.5)
    expect(state.strategyCases).toHaveLength(18)
  })
})
