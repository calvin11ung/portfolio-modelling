function formatTimestamp(date = new Date()) {
  const pad = value => String(value).padStart(2, '0')
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate())
  ].join('') + '-' + [
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds())
  ].join('')
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value))
}

export function buildModelExportPayload(state, strategyResults) {
  return {
    exportType: 'household-strategy-model',
    exportVersion: 1,
    exportedAt: new Date().toISOString(),
    assumptions: {
      note: 'Planning-grade export intended for external verification and LLM review.'
    },
    inputs: deepClone({
      householdGoal: state.householdGoal,
      people: state.people,
      properties: state.properties,
      strategyCases: state.strategyCases,
      activeCaseId: state.activeCaseId,
      activePropertyId: state.activeId
    }),
    results: deepClone({
      activeCase: strategyResults.activeCase,
      caseResults: strategyResults.caseResults
    })
  }
}

export function downloadExportJson(payload) {
  const json = JSON.stringify(payload, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `household-strategy-export-${formatTimestamp()}.json`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
