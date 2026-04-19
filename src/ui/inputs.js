import { fmt } from '../utils/format.js'

function num(id) { const el = document.getElementById(id); return el ? (parseFloat(el.value) || 0) : 0 }
function str(id) { const el = document.getElementById(id); return el ? el.value : '' }
function set(id, val) { const el = document.getElementById(id); if (el) el.value = val }

// ============ GATHER ============

export function gatherPropertyForm() {
  const container = document.getElementById('property-form-container')
  const mode = container?.dataset.mode ?? 'buying'

  const base = {
    mode,
    state:            mode === 'owning' ? str('stateOwn')        : str('state'),
    propertyType:     mode === 'owning' ? str('propertyTypeOwn') : str('propertyType'),
    landValue:        mode === 'owning' ? num('landValueOwn')    : num('landValue'),
    yearBuilt:        mode === 'owning' ? num('yearBuiltOwn')    : num('yearBuilt'),
    interestRate:     parseFloat(document.getElementById('s-interestRate')?.value) || 6.2,
    loanType:         str('loanType'),
    ioYears:          num('ioYears'),
    weeklyRent:       num('weeklyRent'),
    vacancyWeeks:     parseFloat(document.getElementById('s-vacancyWeeks')?.value) || 2,
    council:          num('council'),
    strata:           num('strata'),
    insurance:        num('insurance'),
    maintenance:      num('maintenance'),
    pmPct:            num('pmPct'),
    expenseInflation: num('expenseInflation'),
    div43Value:       num('div43Value'),
    div40Value:       num('div40Value'),
    div40Rate:        num('div40Rate'),
    sellingCostsPct:  num('sellingCostsPct'),
    capitalGrowth:    parseFloat(document.getElementById('s-capitalGrowth')?.value) || 5,
    rentGrowth:       parseFloat(document.getElementById('s-rentGrowth')?.value) || 3,
    years:            parseInt(document.getElementById('s-years')?.value, 10) || 10,
  }

  if (mode === 'owning') {
    return {
      ...base,
      purchasePrice:      num('purchasePriceOwn'),
      dateBought:         str('dateBought'),
      currentValue:       num('currentValue'),
      currentLoanBalance: num('currentLoanBalance'),
      remainingLoanTerm:  num('remainingLoanTerm'),
    }
  } else {
    return {
      ...base,
      purchasePrice:    num('purchasePrice'),
      depositPct:       num('depositPct'),
      stampDuty:        num('stampDuty'),
      legals:           num('legals'),
      inspections:      num('inspections'),
      buyersAgentFees:  num('buyersAgentFees'),
      loanTerm:         num('loanTerm'),
    }
  }
}

export function gatherGlobalInputs() {
  return {
    salary:          num('salary'),
    salaryGrowth:    num('salaryGrowth'),
    livingExpenses:  num('livingExpenses'),
    livingExpenseInflation: num('livingExpenseInflation'),
    cgtDiscount:     parseFloat(document.getElementById('cgtDiscount')?.value) / 100 || 0.5,
    etfDistYield:    num('etfDistYield'),
    etfCapitalGrowth: num('etfCapitalGrowth'),
    etfDrawdownPct:  num('etfDrawdownPct'),
  }
}

// ============ RENDER FORM ============

export function renderPropertyForm(property) {
  if (!property) return
  const { mode, name, inputs: inp } = property
  const container = document.getElementById('property-form-container')

  // Mode toggle
  container.dataset.mode = mode
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode)
  })

  set('propertyName', name)

  if (mode === 'owning') {
    set('purchasePriceOwn',   inp.purchasePrice ?? '')
    set('dateBought',         inp.dateBought ?? '')
    set('stateOwn',           inp.state ?? 'NSW')
    set('propertyTypeOwn',    inp.propertyType ?? 'established')
    set('landValueOwn',       inp.landValue ?? '')
    set('yearBuiltOwn',       inp.yearBuilt ?? '')
    set('currentValue',       inp.currentValue ?? '')
    set('currentLoanBalance', inp.currentLoanBalance ?? '')
    set('remainingLoanTerm',  inp.remainingLoanTerm ?? '')
  } else {
    set('purchasePrice',    inp.purchasePrice ?? '')
    set('state',            inp.state ?? 'NSW')
    set('propertyType',     inp.propertyType ?? 'established')
    set('landValue',        inp.landValue ?? '')
    set('yearBuilt',        inp.yearBuilt ?? '')
    set('stampDuty',        inp.stampDuty ?? '')
    set('legals',           inp.legals ?? '')
    set('inspections',      inp.inspections ?? '')
    set('buyersAgentFees',  inp.buyersAgentFees ?? '')
    set('depositPct',       inp.depositPct ?? '')
    set('loanTerm',         inp.loanTerm ?? '')
  }

  // Shared
  set('loanType',         inp.loanType ?? 'PI')
  set('ioYears',          inp.ioYears ?? '')
  set('weeklyRent',       inp.weeklyRent ?? '')
  set('council',          inp.council ?? '')
  set('strata',           inp.strata ?? '')
  set('insurance',        inp.insurance ?? '')
  set('maintenance',      inp.maintenance ?? '')
  set('pmPct',            inp.pmPct ?? '')
  set('expenseInflation', inp.expenseInflation ?? '')
  set('div43Value',       inp.div43Value ?? '')
  set('div40Value',       inp.div40Value ?? '')
  set('div40Rate',        inp.div40Rate ?? '')
  set('sellingCostsPct',  inp.sellingCostsPct ?? '')

  // Sliders
  const ir = inp.interestRate ?? 6.2
  const cg = inp.capitalGrowth ?? 5
  const rg = inp.rentGrowth ?? 3
  const vw = inp.vacancyWeeks ?? 2
  const yr = inp.years ?? 10

  set('s-interestRate',  ir)
  set('interestRate',    ir)
  set('s-capitalGrowth', cg)
  set('s-rentGrowth',    rg)
  set('s-vacancyWeeks',  vw)
  set('s-years',         yr)

  updateSliderDisplays({ interestRate: ir, capitalGrowth: cg, rentGrowth: rg, vacancyWeeks: vw, years: yr })
}

export function updateSliderDisplays(inp) {
  const s = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val }
  s('v-interestRate',  (inp.interestRate ?? 6.2).toFixed(2) + '%')
  s('v-capitalGrowth', (inp.capitalGrowth ?? 5).toFixed(1) + '%')
  s('v-rentGrowth',    (inp.rentGrowth ?? 3).toFixed(1) + '%')
  s('v-vacancyWeeks',  inp.vacancyWeeks ?? 2)
  s('v-years',         inp.years ?? 10)
}

export function renderGlobalInputs(globalInputs) {
  set('salary',           globalInputs.salary)
  set('salaryGrowth',     globalInputs.salaryGrowth)
  set('livingExpenses',   globalInputs.livingExpenses)
  set('livingExpenseInflation', globalInputs.livingExpenseInflation)
  set('cgtDiscount',      Math.round(globalInputs.cgtDiscount * 100).toString())
  set('etfDistYield',     globalInputs.etfDistYield)
  set('etfCapitalGrowth', globalInputs.etfCapitalGrowth)
  set('etfDrawdownPct',   globalInputs.etfDrawdownPct)
}

// ============ PROPERTY LIST ============

export function renderPropertyList(properties, activeId, resultsCache, options = {}) {
  const container = document.getElementById('property-list')
  const { draftProperty = null, draftKind = null } = options

  const listProperties = draftProperty
    ? (draftKind === 'create'
        ? [draftProperty, ...properties]
        : properties.map(p => (p.id === draftProperty.id ? draftProperty : p)))
    : properties

  if (listProperties.length === 0) {
    container.innerHTML = '<div class="property-list-empty">No properties yet</div>'
    return
  }

  container.innerHTML = listProperties.map(p => {
    const result = resultsCache[p.id]
    const equity = result
      ? '$' + fmtShortNum(result.sale.netSaleProceeds)
      : '—'
    const irr = result && isFinite(result.returns.irr)
      ? (result.returns.irr * 100).toFixed(1) + '%'
      : ''
    const isActive = p.id === activeId
    const isDraft = draftProperty?.id === p.id
    const modeLabel = p.mode === 'owning' ? 'Own' : 'Buying'
    const statusBadge = isDraft
      ? `<span class="badge badge-owning">${draftKind === 'create' ? 'Draft' : 'Editing'}</span>`
      : ''
    return `<div class="property-pill${isActive ? ' active' : ''}${isDraft ? ' draft' : ''}" data-id="${p.id}">
      <div class="pill-main">
        <span class="pill-name">${escapeHtml(p.name || 'Unnamed')}</span>
        <span class="badge badge-${p.mode}">${modeLabel}</span>
        ${statusBadge}
      </div>
      <div class="pill-meta">
        <span class="pill-equity">${equity}</span>
        ${irr ? `<span class="pill-irr">${irr} IRR</span>` : ''}
        ${isDraft ? '' : `<button class="pill-delete" data-id="${p.id}" title="Remove property">×</button>`}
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
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
