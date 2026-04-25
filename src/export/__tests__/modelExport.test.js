import { describe, expect, it } from 'vitest'
import { buildModelExportPayload } from '../modelExport.js'

describe('buildModelExportPayload', () => {
  it('includes raw inputs and computed results for external verification', () => {
    const state = {
      householdGoal: { targetYearShort: 2031 },
      people: [{ id: 'you', name: 'You' }],
      properties: [{ id: 'p1', name: 'IP 1' }],
      strategyCases: [{ id: '2031-offset', name: '2031 offset' }],
      activeCaseId: '2031-offset',
      activeId: 'p1'
    }
    const results = {
      activeCase: { caseId: '2031-offset' },
      caseResults: [{ caseId: '2031-offset', annualRows: [{ year: 2031 }] }]
    }

    const payload = buildModelExportPayload(state, results)

    expect(payload.exportType).toBe('household-strategy-model')
    expect(payload.inputs.householdGoal.targetYearShort).toBe(2031)
    expect(payload.inputs.properties[0].id).toBe('p1')
    expect(payload.results.caseResults[0].annualRows[0].year).toBe(2031)
  })
})
