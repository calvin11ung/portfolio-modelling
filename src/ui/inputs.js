import { fmt } from '../utils/format.js'

function num(id) {
  const el = document.getElementById(id)
  return el ? (parseFloat(el.value) || 0) : 0
}

function str(id) {
  const el = document.getElementById(id)
  return el ? el.value : ''
}

function checked(id) {
  const el = document.getElementById(id)
  return Boolean(el?.checked)
}

function set(id, val) {
  const el = document.getElementById(id)
  if (el) el.value = val
}

function setChecked(id, val) {
  const el = document.getElementById(id)
  if (el) el.checked = Boolean(val)
}

export function gatherPropertyForm() {
  const container = document.getElementById('property-form-container')
  const mode = container?.dataset.mode ?? 'buying'

  const base = {
    mode,
    state: mode === 'owning' ? str('stateOwn') : str('state'),
    propertyType: mode === 'owning' ? str('propertyTypeOwn') : str('propertyType'),
    landValue: mode === 'owning' ? num('landValueOwn') : num('landValue'),
    yearBuilt: mode === 'owning' ? num('yearBuiltOwn') : num('yearBuilt'),
    interestRate: parseFloat(document.getElementById('s-interestRate')?.value) || 6.2,
    loanType: str('loanType'),
    ioYears: num('ioYears'),
    weeklyRent: num('weeklyRent'),
    vacancyWeeks: parseFloat(document.getElementById('s-vacancyWeeks')?.value) || 2,
    council: num('council'),
    strata: num('strata'),
    insurance: num('insurance'),
    maintenance: num('maintenance'),
    pmPct: num('pmPct'),
    expenseInflation: num('expenseInflation'),
    div43Value: num('div43Value'),
    div40Value: num('div40Value'),
    div40Rate: num('div40Rate'),
    sellingCostsPct: num('sellingCostsPct'),
    capitalGrowth: parseFloat(document.getElementById('s-capitalGrowth')?.value) || 5,
    rentGrowth: parseFloat(document.getElementById('s-rentGrowth')?.value) || 3,
    years: parseInt(document.getElementById('s-years')?.value, 10) || 10,
    ownerId: str('ownerId'),
    strategyScope: str('strategyScope'),
    cgtDiscountOverride: str('propertyCgtDiscountOverride'),
    useOffsetStrategy: checked('useOffsetStrategy'),
    sellInSellStrategy: checked('sellInSellStrategy'),
    plannedSaleYear: num('plannedSaleYear')
  }

  if (mode === 'owning') {
    return {
      ...base,
      purchasePrice: num('purchasePriceOwn'),
      dateBought: str('dateBought'),
      historicStampDuty: num('historicStampDuty'),
      historicLegals: num('historicLegals'),
      capitalImprovements: num('capitalImprovements'),
      currentValue: num('currentValue'),
      currentLoanBalance: num('currentLoanBalance'),
      remainingLoanTerm: num('remainingLoanTerm'),
      maxRedrawLvr: num('maxRedrawLvr')
    }
  }

  return {
    ...base,
    purchasePrice: num('purchasePrice'),
    purchaseYear: num('purchaseYear'),
    depositPct: num('depositPct'),
    stampDuty: num('stampDuty'),
    legals: num('legals'),
    inspections: num('inspections'),
    buyersAgentFees: num('buyersAgentFees'),
    loanTerm: num('loanTerm'),
    fundingSourcePropertyId: str('fundingSourcePropertyId')
  }
}

export function gatherHouseholdGoal() {
  return {
    targetYearShort: num('targetYearShort'),
    targetYearLong: num('targetYearLong'),
    pporPriceToday: num('pporPriceToday'),
    sydneyGrowth: num('sydneyGrowth'),
    depositPct: num('depositPctGoal'),
    pporBuyingCosts: num('pporBuyingCosts'),
    cashBuffer: num('cashBuffer'),
    startingLiquidCapital: num('startingLiquidCapital'),
    pporInterestRate: num('pporInterestRate'),
    pporLoanTerm: num('pporLoanTerm'),
    livingExpenses: num('livingExpenses'),
    livingExpenseInflation: num('livingExpenseInflation'),
    cgtDiscount: parseFloat(document.getElementById('cgtDiscount')?.value) / 100 || 0.5,
    etfDistYield: num('etfDistYield'),
    etfCapitalGrowth: num('etfCapitalGrowth')
  }
}

export function gatherPeople() {
  return [
    {
      id: 'you',
      name: str('youName'),
      salary: num('youSalary'),
      salaryGrowth: num('youSalaryGrowth'),
      sellIncomeMode: str('youSellIncomeMode'),
      reducedSalary: num('youReducedSalary')
    },
    {
      id: 'partner',
      name: str('partnerName'),
      salary: num('partnerSalary'),
      salaryGrowth: num('partnerSalaryGrowth'),
      sellIncomeMode: str('partnerSellIncomeMode'),
      reducedSalary: num('partnerReducedSalary')
    }
  ]
}

function renderFundingSourceOptions(property, properties = []) {
  const select = document.getElementById('fundingSourcePropertyId')
  if (!select) return

  const owningProperties = properties.filter(item => item.mode === 'owning')
  const options = ['<option value="">No redraw source selected</option>']
  owningProperties.forEach(item => {
    options.push(`<option value="${item.id}">${escapeHtml(item.name || 'Unnamed property')}</option>`)
  })
  select.innerHTML = options.join('')
  select.disabled = property.mode !== 'buying' || owningProperties.length === 0
}

export function renderPropertyForm(property, properties = []) {
  if (!property) return
  const { mode, name, inputs: inp } = property
  const container = document.getElementById('property-form-container')

  container.dataset.mode = mode
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode)
  })

  set('propertyName', name)
  set('ownerId', inp.ownerId ?? 'you')
  set('strategyScope', inp.strategyScope ?? 'all')
  set('propertyCgtDiscountOverride', inp.cgtDiscountOverride ?? '')
  setChecked('useOffsetStrategy', inp.useOffsetStrategy)
  setChecked('sellInSellStrategy', inp.sellInSellStrategy)
  set('plannedSaleYear', inp.plannedSaleYear ?? '')
  renderFundingSourceOptions(property, properties)

  if (mode === 'owning') {
    set('purchasePriceOwn', inp.purchasePrice ?? '')
    set('dateBought', inp.dateBought ?? '')
    set('historicStampDuty', inp.historicStampDuty ?? '')
    set('historicLegals', inp.historicLegals ?? '')
    set('capitalImprovements', inp.capitalImprovements ?? '')
    set('stateOwn', inp.state ?? 'NSW')
    set('propertyTypeOwn', inp.propertyType ?? 'established')
    set('landValueOwn', inp.landValue ?? '')
    set('yearBuiltOwn', inp.yearBuilt ?? '')
    set('currentValue', inp.currentValue ?? '')
    set('currentLoanBalance', inp.currentLoanBalance ?? '')
    set('remainingLoanTerm', inp.remainingLoanTerm ?? '')
    set('maxRedrawLvr', inp.maxRedrawLvr ?? 80)
  } else {
    set('purchasePrice', inp.purchasePrice ?? '')
    set('purchaseYear', inp.purchaseYear ?? '')
    set('state', inp.state ?? 'NSW')
    set('propertyType', inp.propertyType ?? 'established')
    set('landValue', inp.landValue ?? '')
    set('yearBuilt', inp.yearBuilt ?? '')
    set('stampDuty', inp.stampDuty ?? '')
    set('legals', inp.legals ?? '')
    set('inspections', inp.inspections ?? '')
    set('buyersAgentFees', inp.buyersAgentFees ?? '')
    set('depositPct', inp.depositPct ?? '')
    set('loanTerm', inp.loanTerm ?? '')
    set('fundingSourcePropertyId', inp.fundingSourcePropertyId ?? '')
  }

  set('loanType', inp.loanType ?? 'PI')
  set('ioYears', inp.ioYears ?? '')
  set('weeklyRent', inp.weeklyRent ?? '')
  set('council', inp.council ?? '')
  set('strata', inp.strata ?? '')
  set('insurance', inp.insurance ?? '')
  set('maintenance', inp.maintenance ?? '')
  set('pmPct', inp.pmPct ?? '')
  set('expenseInflation', inp.expenseInflation ?? '')
  set('div43Value', inp.div43Value ?? '')
  set('div40Value', inp.div40Value ?? '')
  set('div40Rate', inp.div40Rate ?? '')
  set('sellingCostsPct', inp.sellingCostsPct ?? '')

  const ir = inp.interestRate ?? 6.2
  const cg = inp.capitalGrowth ?? 5
  const rg = inp.rentGrowth ?? 3
  const vw = inp.vacancyWeeks ?? 2
  const yr = inp.years ?? 10

  set('s-interestRate', ir)
  set('interestRate', ir)
  set('s-capitalGrowth', cg)
  set('s-rentGrowth', rg)
  set('s-vacancyWeeks', vw)
  set('s-years', yr)

  updateSliderDisplays({ interestRate: ir, capitalGrowth: cg, rentGrowth: rg, vacancyWeeks: vw, years: yr })
}

export function updateSliderDisplays(inp) {
  const sync = (id, val) => {
    const el = document.getElementById(id)
    if (el) el.textContent = val
  }
  sync('v-interestRate', (inp.interestRate ?? 6.2).toFixed(2) + '%')
  sync('v-capitalGrowth', (inp.capitalGrowth ?? 5).toFixed(1) + '%')
  sync('v-rentGrowth', (inp.rentGrowth ?? 3).toFixed(1) + '%')
  sync('v-vacancyWeeks', inp.vacancyWeeks ?? 2)
  sync('v-years', inp.years ?? 10)
}

export function renderHouseholdGoal(goal) {
  set('targetYearShort', goal.targetYearShort)
  set('targetYearLong', goal.targetYearLong)
  set('pporPriceToday', goal.pporPriceToday)
  set('sydneyGrowth', goal.sydneyGrowth)
  set('depositPctGoal', goal.depositPct)
  set('pporBuyingCosts', goal.pporBuyingCosts)
  set('cashBuffer', goal.cashBuffer)
  set('startingLiquidCapital', goal.startingLiquidCapital ?? 0)
  set('pporInterestRate', goal.pporInterestRate)
  set('pporLoanTerm', goal.pporLoanTerm)
  set('livingExpenses', goal.livingExpenses)
  set('livingExpenseInflation', goal.livingExpenseInflation)
  set('cgtDiscount', Math.round(goal.cgtDiscount * 100))
  set('etfDistYield', goal.etfDistYield)
  set('etfCapitalGrowth', goal.etfCapitalGrowth)
}

export function renderPeople(people) {
  const you = people.find(person => person.id === 'you')
  const partner = people.find(person => person.id === 'partner')

  if (you) {
    set('youName', you.name)
    set('youSalary', you.salary)
    set('youSalaryGrowth', you.salaryGrowth)
    set('youSellIncomeMode', you.sellIncomeMode)
    set('youReducedSalary', you.reducedSalary)
  }

  if (partner) {
    set('partnerName', partner.name)
    set('partnerSalary', partner.salary)
    set('partnerSalaryGrowth', partner.salaryGrowth)
    set('partnerSellIncomeMode', partner.sellIncomeMode)
    set('partnerReducedSalary', partner.reducedSalary)
  }
}

export function renderPropertyList(properties, activeId, resultsByCase, options = {}) {
  const container = document.getElementById('property-list')
  const { draftProperty = null, draftKind = null } = options

  const listProperties = draftProperty
    ? (draftKind === 'create'
        ? [draftProperty, ...properties]
        : properties.map(property => (property.id === draftProperty.id ? draftProperty : property)))
    : properties

  if (listProperties.length === 0) {
    container.innerHTML = '<div class="property-list-empty">No properties yet</div>'
    return
  }

  const activeCase = resultsByCase?.activeCase

  container.innerHTML = listProperties.map(property => {
    const snapshot = activeCase?.propertySnapshots?.find(item => item.propertyId === property.id)
    const ownerLabel = property.inputs.ownerId === 'partner' ? 'Partner' : 'You'
    const strategyLabels = {
      all: 'Base',
      'partner-buy-ip-only': 'Partner buy only',
      'you-buy-ip-only': 'Your buy only'
    }
    const strategyLabel = strategyLabels[property.inputs.strategyScope] ?? 'Base'
    const equity = snapshot ? '$' + fmtShortNum(snapshot.equityAtPurchase) : '—'
    const isActive = property.id === activeId
    const isDraft = draftProperty?.id === property.id
    const statusBadge = isDraft
      ? `<span class="badge badge-owning">${draftKind === 'create' ? 'Draft' : 'Editing'}</span>`
      : ''
    return `<div class="property-pill${isActive ? ' active' : ''}${isDraft ? ' draft' : ''}" data-id="${property.id}">
      <div class="pill-main">
        <span class="pill-name">${escapeHtml(property.name || 'Unnamed')}</span>
        <span class="badge badge-${property.mode}">${property.mode === 'owning' ? 'Own' : 'Buying'}</span>
        ${statusBadge}
      </div>
      <div class="pill-meta">
        <span class="pill-equity">${equity}</span>
        <span class="pill-irr">${ownerLabel}</span>
        <span class="pill-irr">${strategyLabel}</span>
        ${isDraft ? '' : `<button class="pill-delete" data-id="${property.id}" title="Remove property">×</button>`}
      </div>
    </div>`
  }).join('')
}

function fmtShortNum(n) {
  if (!isFinite(n)) return '—'
  const abs = Math.abs(n)
  const pre = n < 0 ? '−' : ''
  if (abs >= 1e6) return pre + (abs / 1e6).toFixed(2) + 'M'
  if (abs >= 1e3) return pre + (abs / 1e3).toFixed(0) + 'k'
  return pre + Math.round(abs)
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
