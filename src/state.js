import { calcStampDuty } from './calc/stampDuty.js'

const CURRENT_YEAR = new Date().getFullYear()

const BUYING_DEFAULTS = {
  purchasePrice: 900000,
  purchaseYear: CURRENT_YEAR + 1,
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
  years: 10,
  ownerId: 'you',
  strategyScope: 'all',
  cgtDiscountOverride: '',
  fundingSourcePropertyId: '',
  useOffsetStrategy: false,
  sellInSellStrategy: false,
  plannedSaleYear: CURRENT_YEAR + 5
}

const OWNING_DEFAULTS = {
  purchasePrice: 700000,
  dateBought: '2020-01',
  historicStampDuty: 0,
  historicLegals: 0,
  capitalImprovements: 0,
  state: 'NSW',
  propertyType: 'established',
  landValue: 400000,
  yearBuilt: 2005,
  currentValue: 950000,
  currentLoanBalance: 500000,
  remainingLoanTerm: 25,
  maxRedrawLvr: 80,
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
  years: 10,
  ownerId: 'you',
  strategyScope: 'all',
  cgtDiscountOverride: '',
  useOffsetStrategy: false,
  sellInSellStrategy: false,
  plannedSaleYear: CURRENT_YEAR + 5
}

const HOUSEHOLD_GOAL_DEFAULTS = {
  currentYear: CURRENT_YEAR,
  targetYearShort: CURRENT_YEAR + 5,
  targetYearLong: CURRENT_YEAR + 10,
  pporPriceToday: 1800000,
  sydneyGrowth: 5,
  depositPct: 20,
  pporBuyingCosts: 90000,
  cashBuffer: 50000,
  startingLiquidCapital: 120000,
  pporInterestRate: 6,
  pporLoanTerm: 30,
  livingExpenses: 90000,
  livingExpenseInflation: 3,
  cgtDiscount: 0.5,
  etfDistYield: 2,
  etfCapitalGrowth: 6
}

const PEOPLE_DEFAULTS = [
  {
    id: 'you',
    name: 'You',
    salary: 150000,
    salaryGrowth: 3,
    sellIncomeMode: 'normal',
    reducedSalary: 110000
  },
  {
    id: 'partner',
    name: 'Partner',
    salary: 120000,
    salaryGrowth: 3,
    sellIncomeMode: 'reduced',
    reducedSalary: 70000
  }
]

const STORAGE_KEY = 'portfolioState'
const SHARED_MODE_FIELDS = ['purchasePrice', 'interestRate', 'loanType', 'ioYears', 'weeklyRent', 'vacancyWeeks',
  'council', 'strata', 'insurance', 'maintenance', 'pmPct', 'expenseInflation',
  'div43Value', 'div40Value', 'div40Rate', 'sellingCostsPct',
  'capitalGrowth', 'rentGrowth', 'years', 'state', 'propertyType', 'landValue', 'yearBuilt',
  'ownerId', 'strategyScope', 'useOffsetStrategy', 'sellInSellStrategy', 'plannedSaleYear']

let state = createDefaultState()

function createDefaultState() {
  const householdGoal = { ...HOUSEHOLD_GOAL_DEFAULTS }
  const properties = [
    buildProperty('Your IP', 'owning'),
    buildProperty("Partner's IP", 'owning')
  ]
  properties[0].inputs.ownerId = 'you'
  properties[0].inputs.useOffsetStrategy = true
  properties[0].inputs.sellInSellStrategy = true
  properties[0].inputs.plannedSaleYear = householdGoal.targetYearShort
  properties[1].inputs.ownerId = 'partner'
  properties[1].inputs.useOffsetStrategy = false
  properties[1].inputs.sellInSellStrategy = false
  properties[1].inputs.plannedSaleYear = householdGoal.targetYearShort
  return {
    householdGoal,
    people: PEOPLE_DEFAULTS.map(person => ({ ...person })),
    properties,
    activeId: properties[0]?.id ?? null,
    strategyCases: buildDefaultStrategyCases(householdGoal),
    activeCaseId: null
  }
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

function normaliseHouseholdGoal(goal = {}, legacyGlobalInputs = null) {
  const fromLegacy = legacyGlobalInputs
    ? {
        livingExpenses: legacyGlobalInputs.livingExpenses,
        livingExpenseInflation: legacyGlobalInputs.livingExpenseInflation,
        cgtDiscount: legacyGlobalInputs.cgtDiscount,
        etfDistYield: legacyGlobalInputs.etfDistYield,
        etfCapitalGrowth: legacyGlobalInputs.etfCapitalGrowth
      }
    : {}
  return {
    ...HOUSEHOLD_GOAL_DEFAULTS,
    ...fromLegacy,
    ...(goal ?? {})
  }
}

function normalisePeople(people = [], legacyGlobalInputs = null) {
  const defaults = PEOPLE_DEFAULTS.map(person => ({ ...person }))
  if (!Array.isArray(people) || people.length === 0) {
    if (!legacyGlobalInputs) return defaults
    defaults[0] = {
      ...defaults[0],
      salary: legacyGlobalInputs.salary ?? defaults[0].salary,
      salaryGrowth: legacyGlobalInputs.salaryGrowth ?? defaults[0].salaryGrowth
    }
    return defaults
  }
  return defaults.map(defaultPerson => {
    const existing = people.find(person => person.id === defaultPerson.id)
    return existing ? { ...defaultPerson, ...existing } : defaultPerson
  })
}

function normaliseProperty(property, index, goal) {
  const defaults = getDefaultsForMode(property.mode)
  const inputs = { ...defaults, ...(property.inputs ?? {}) }
  if (property.mode === 'buying') {
    inputs.stampDuty = Math.round(calcStampDuty(inputs.state, inputs.purchasePrice))
    inputs.purchaseYear = inputs.purchaseYear ?? CURRENT_YEAR + 1
    if (inputs.strategyScope === 'new-ip-only') inputs.strategyScope = 'partner-buy-ip-only'
  }
  inputs.ownerId = inputs.ownerId ?? (index % 2 === 0 ? 'you' : 'partner')
  inputs.strategyScope = inputs.strategyScope ?? 'all'
  inputs.cgtDiscountOverride = inputs.cgtDiscountOverride ?? ''
  if (property.mode === 'owning') {
    inputs.maxRedrawLvr = inputs.maxRedrawLvr ?? 80
  } else {
    inputs.fundingSourcePropertyId = inputs.fundingSourcePropertyId ?? ''
  }
  inputs.useOffsetStrategy = Boolean(inputs.useOffsetStrategy)
  inputs.sellInSellStrategy = Boolean(inputs.sellInSellStrategy)
  inputs.plannedSaleYear = inputs.plannedSaleYear ?? goal.targetYearShort
  return {
    id: property.id ?? crypto.randomUUID(),
    name: property.name ?? `Property ${index + 1}`,
    mode: property.mode ?? 'owning',
    inputs
  }
}

function ensureAtLeastOneProperty(goal) {
  if (state.properties.length > 0) return
  state.properties = createDefaultState().properties.map(property => ({
    ...property,
    inputs: { ...property.inputs, plannedSaleYear: goal.targetYearShort }
  }))
  state.activeId = state.properties[0]?.id ?? null
}

function buildDefaultStrategyCases(goal = state.householdGoal) {
  const years = [goal.targetYearShort, goal.targetYearLong]
  const types = [
    { slug: 'offset', label: 'Offset / cash reserve' },
    { slug: 'etf', label: 'ETF instead of another IP' },
    { slug: 'partner-buy-ip', label: 'Partner buys another IP' },
    { slug: 'partner-buy-ip-etf', label: 'Partner buys another IP + ETFs' },
    { slug: 'you-buy-ip', label: 'You buy another IP' },
    { slug: 'you-buy-ip-etf', label: 'You buy another IP + ETFs' },
    { slug: 'both-buy-ip', label: 'Both buy another IP' },
    { slug: 'both-buy-ip-etf', label: 'Both buy another IP + ETFs' },
    { slug: 'sell-ip', label: 'Sell marked IP in lower-income year' }
  ]
  return years.flatMap((targetYear, index) => {
    const horizonLabel = index === 0 ? '5y' : '10y'
    return types.map(type => ({
      id: `${targetYear}-${type.slug}`,
      targetYear,
      strategyType: type.slug,
      name: `${targetYear} · ${type.label}`,
      shortLabel: `${horizonLabel} · ${type.slug}`,
      note: type.slug === 'partner-buy-ip'
        ? 'Includes partner-buy properties, uses redraw for deposit, and household liquid capital for purchase costs.'
        : type.slug === 'partner-buy-ip-etf'
          ? 'Funds the partner buy-IP purchase as usual, then invests leftover cash and future surplus into ETFs instead of continuing to build offset cash.'
        : type.slug === 'you-buy-ip'
          ? 'Includes your buy-IP properties, uses redraw for deposit, and household liquid capital for purchase costs.'
        : type.slug === 'you-buy-ip-etf'
          ? 'Funds your buy-IP purchase as usual, then invests leftover cash and future surplus into ETFs instead of continuing to build offset cash.'
        : type.slug === 'both-buy-ip'
          ? 'Includes both partner-buy and your-buy properties, using redraw for each deposit and household liquid capital for all purchase costs.'
        : type.slug === 'both-buy-ip-etf'
          ? 'Funds both buy-IP purchases as usual, then invests leftover cash and future surplus into ETFs instead of continuing to build offset cash.'
        : type.slug === 'sell-ip'
          ? 'Sells properties marked for the sell scenario and applies the owner’s sell-year income setting.'
        : type.slug === 'etf'
          ? 'Directs positive household surplus and starting liquid capital into ETFs, then sells only enough units to fund the PPOR upfront.'
          : 'Keeps starting liquid capital and future surplus liquid for the future PPOR deposit.'
    }))
  })
}

function syncStrategyCases() {
  state.strategyCases = buildDefaultStrategyCases(state.householdGoal)
  if (!state.activeCaseId || !state.strategyCases.find(caseItem => caseItem.id === state.activeCaseId)) {
    state.activeCaseId = state.strategyCases[0]?.id ?? null
  }
}

export function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && Array.isArray(parsed.properties)) {
        const householdGoal = normaliseHouseholdGoal(parsed.householdGoal, parsed.globalInputs)
        state = {
          householdGoal,
          people: normalisePeople(parsed.people, parsed.globalInputs),
          properties: parsed.properties.map((property, index) => normaliseProperty(property, index, householdGoal)),
          activeId: parsed.activeId ?? null,
          strategyCases: Array.isArray(parsed.strategyCases) && parsed.strategyCases.length > 0
            ? parsed.strategyCases
            : buildDefaultStrategyCases(householdGoal),
          activeCaseId: parsed.activeCaseId ?? null
        }
      }
    }
  } catch (_) {}

  ensureAtLeastOneProperty(state.householdGoal)
  if (!state.activeId || !state.properties.find(property => property.id === state.activeId)) {
    state.activeId = state.properties[0]?.id ?? null
  }
  syncStrategyCases()
  saveToStorage()
}

export function getState() { return state }

export function getActiveProperty() {
  return state.properties.find(property => property.id === state.activeId) ?? null
}

export function addProperty(name, mode) {
  const property = buildProperty(name, mode)
  property.inputs.plannedSaleYear = state.householdGoal.targetYearShort
  state.properties.push(property)
  state.activeId = property.id
  saveToStorage()
  return property
}

export function createPropertyDraft(name = 'New property', mode = 'buying') {
  const property = buildProperty(name, mode)
  property.inputs.plannedSaleYear = state.householdGoal.targetYearShort
  return property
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
    next.inputs.historicStampDuty = property.inputs.stampDuty ?? 0
    next.inputs.historicLegals = (property.inputs.legals ?? 0) + (property.inputs.inspections ?? 0)
  }

  if (mode === 'buying') {
    next.inputs.stampDuty = Math.round(calcStampDuty(next.inputs.state, next.inputs.purchasePrice))
    next.inputs.purchaseYear = property.inputs.purchaseYear ?? CURRENT_YEAR + 1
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
  const idx = state.properties.findIndex(saved => saved.id === id)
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
  const idx = state.properties.findIndex(property => property.id === id)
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

export function setActiveCaseId(id) {
  state.activeCaseId = id
  saveToStorage()
}

export function updatePropertyInputs(id, partial) {
  const property = state.properties.find(item => item.id === id)
  if (property) {
    Object.assign(property.inputs, partial)
    saveToStorage()
  }
}

export function setPropertyMode(id, mode) {
  const property = state.properties.find(item => item.id === id)
  if (!property) return
  if (property.mode === mode) return
  const converted = convertPropertyToMode(property, mode)
  property.mode = converted.mode
  property.inputs = converted.inputs
  saveToStorage()
}

export function updatePropertyName(id, name) {
  const property = state.properties.find(item => item.id === id)
  if (property) {
    property.name = name
    saveToStorage()
  }
}

export function updateHouseholdGoal(partial) {
  Object.assign(state.householdGoal, partial)
  syncStrategyCases()
  saveToStorage()
}

export function updatePerson(id, partial) {
  const person = state.people.find(item => item.id === id)
  if (!person) return
  Object.assign(person, partial)
  saveToStorage()
}

export function replacePeople(nextPeople) {
  state.people = nextPeople.map(person => ({ ...person }))
  saveToStorage()
}

export function regenerateStrategyCases() {
  syncStrategyCases()
  saveToStorage()
}

export { buildDefaultStrategyCases }
