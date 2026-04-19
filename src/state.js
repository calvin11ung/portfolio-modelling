import { calcStampDuty } from './calc/stampDuty.js'

const BUYING_DEFAULTS = {
  purchasePrice: 900000,
  state: 'NSW',
  propertyType: 'established',
  landValue: 500000,
  yearBuilt: 2010,
  stampDuty: 0,
  legals: 2000,
  inspections: 800,
  buyersAgentFees: 22000,
  depositPct: 20,
  interestRate: 6.2,
  loanType: 'PI',
  loanTerm: 30,
  ioYears: 5,
  weeklyRent: 700,
  vacancyWeeks: 2,
  council: 1800,
  strata: 3500,
  insurance: 1500,
  maintenance: 2000,
  pmPct: 7,
  expenseInflation: 3,
  div43Value: 400000,
  div40Value: 0,
  div40Rate: 18,
  sellingCostsPct: 2.5,
  capitalGrowth: 5,
  rentGrowth: 3,
  years: 10
}

const OWNING_DEFAULTS = {
  purchasePrice: 700000,
  dateBought: '2020-01',
  state: 'NSW',
  propertyType: 'established',
  landValue: 400000,
  yearBuilt: 2005,
  currentValue: 950000,
  currentLoanBalance: 500000,
  remainingLoanTerm: 25,
  interestRate: 6.2,
  loanType: 'PI',
  ioYears: 5,
  weeklyRent: 750,
  vacancyWeeks: 2,
  council: 1800,
  strata: 0,
  insurance: 1500,
  maintenance: 2000,
  pmPct: 7,
  expenseInflation: 3,
  div43Value: 300000,
  div40Value: 0,
  div40Rate: 18,
  sellingCostsPct: 2.5,
  capitalGrowth: 5,
  rentGrowth: 3,
  years: 10
}

const GLOBAL_DEFAULTS = {
  salary: 150000,
  salaryGrowth: 3,
  livingExpenses: 60000,
  livingExpenseInflation: 3,
  cgtDiscount: 0.5,
  etfDistYield: 2,
  etfCapitalGrowth: 6,
  etfDrawdownPct: 3.5
}

const STORAGE_KEY = 'portfolioState'
const SHARED_MODE_FIELDS = ['purchasePrice', 'interestRate', 'loanType', 'ioYears', 'weeklyRent', 'vacancyWeeks',
  'council', 'strata', 'insurance', 'maintenance', 'pmPct', 'expenseInflation',
  'div43Value', 'div40Value', 'div40Rate', 'sellingCostsPct',
  'capitalGrowth', 'rentGrowth', 'years', 'state', 'propertyType', 'landValue', 'yearBuilt']

let state = {
  globalInputs: { ...GLOBAL_DEFAULTS },
  properties: [],
  activeId: null
}

function getDefaultsForMode(mode) {
  return mode === 'owning' ? OWNING_DEFAULTS : BUYING_DEFAULTS
}

function buildProperty(name, mode, id = crypto.randomUUID()) {
  const property = {
    id,
    name,
    mode,
    inputs: { ...getDefaultsForMode(mode) }
  }
  if (mode === 'buying') {
    property.inputs.stampDuty = Math.round(calcStampDuty(property.inputs.state, property.inputs.purchasePrice))
  }
  return property
}

function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (_) {}
}

export function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && Array.isArray(parsed.properties)) {
        state = parsed
        state.globalInputs = { ...GLOBAL_DEFAULTS, ...(state.globalInputs ?? {}) }
      }
    }
  } catch (_) {}

  if (state.properties.length === 0) {
    addProperty('My property', 'buying')
  } else if (!state.activeId || !state.properties.find(p => p.id === state.activeId)) {
    state.activeId = state.properties[0].id
  }
}

export function getState() { return state }

export function getActiveProperty() {
  return state.properties.find(p => p.id === state.activeId) ?? null
}

export function addProperty(name, mode) {
  const property = buildProperty(name, mode)
  state.properties.push(property)
  state.activeId = property.id
  saveToStorage()
  return property
}

export function createPropertyDraft(name = 'New property', mode = 'buying') {
  return buildProperty(name, mode)
}

export function convertPropertyToMode(property, mode) {
  if (property.mode === mode) {
    return {
      ...property,
      inputs: { ...property.inputs }
    }
  }

  const next = buildProperty(property.name, mode, property.id)
  SHARED_MODE_FIELDS.forEach(key => {
    if (property.inputs[key] !== undefined) next.inputs[key] = property.inputs[key]
  })

  if (mode === 'owning' && property.mode === 'buying' && property.inputs.loanTerm !== undefined) {
    next.inputs.remainingLoanTerm = property.inputs.loanTerm
  }

  if (mode === 'buying') {
    next.inputs.stampDuty = Math.round(calcStampDuty(next.inputs.state, next.inputs.purchasePrice))
  }

  return next
}

export function addPropertyFromDraft(property) {
  const saved = {
    id: crypto.randomUUID(),
    name: property.name,
    mode: property.mode,
    inputs: { ...property.inputs }
  }
  state.properties.push(saved)
  state.activeId = saved.id
  saveToStorage()
  return saved
}

export function replaceProperty(id, property) {
  const idx = state.properties.findIndex(p => p.id === id)
  if (idx === -1) return null
  const saved = {
    id,
    name: property.name,
    mode: property.mode,
    inputs: { ...property.inputs }
  }
  state.properties[idx] = saved
  state.activeId = id
  saveToStorage()
  return saved
}

export function removeProperty(id) {
  const idx = state.properties.findIndex(p => p.id === id)
  if (idx === -1) return
  state.properties.splice(idx, 1)
  if (state.activeId === id) {
    state.activeId = state.properties.length > 0 ? state.properties[Math.max(0, idx - 1)].id : null
  }
  saveToStorage()
}

export function setActiveId(id) {
  state.activeId = id
  saveToStorage()
}

export function updatePropertyInputs(id, partial) {
  const prop = state.properties.find(p => p.id === id)
  if (prop) {
    Object.assign(prop.inputs, partial)
    saveToStorage()
  }
}

export function setPropertyMode(id, mode) {
  const prop = state.properties.find(p => p.id === id)
  if (!prop) return
  if (prop.mode === mode) return
  const converted = convertPropertyToMode(prop, mode)
  prop.mode = converted.mode
  prop.inputs = converted.inputs
  saveToStorage()
}

export function updatePropertyName(id, name) {
  const prop = state.properties.find(p => p.id === id)
  if (prop) { prop.name = name; saveToStorage() }
}

export function updateGlobalInputs(partial) {
  Object.assign(state.globalInputs, partial)
  saveToStorage()
}
