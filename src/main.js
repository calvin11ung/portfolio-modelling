import './style.css'
import {
  loadFromStorage, getState, getActiveProperty,
  removeProperty, setActiveId, updateGlobalInputs, updatePropertyInputs,
  createPropertyDraft, convertPropertyToMode, addPropertyFromDraft, replaceProperty
} from './state.js'
import { calculatePortfolio } from './calc/calculate.js'
import { calcStampDuty } from './calc/stampDuty.js'
import {
  gatherPropertyForm, gatherGlobalInputs,
  renderPropertyForm, renderPropertyList, renderGlobalInputs
} from './ui/inputs.js'
import { renderPortfolio, renderCashFlow, renderSale, renderReturns } from './ui/render.js'

const DRAFT_ID = '__draft_property__'

let resultsCache = {}
let draftSession = null
let recalcTimer = null

function cloneInputs(inputs) {
  return { ...inputs }
}

function buildDraftSession(kind, baseProperty = null) {
  if (kind === 'create') {
    const buyingDraft = createPropertyDraft('New property', 'buying')
    const owningDraft = createPropertyDraft('New property', 'owning')
    return {
      kind,
      propertyId: DRAFT_ID,
      name: 'New property',
      activeMode: 'buying',
      inputsByMode: {
        buying: cloneInputs(buyingDraft.inputs),
        owning: cloneInputs(owningDraft.inputs)
      },
      isDirty: false
    }
  }

  const buyingDraft = baseProperty.mode === 'buying'
    ? baseProperty
    : convertPropertyToMode(baseProperty, 'buying')
  const owningDraft = baseProperty.mode === 'owning'
    ? baseProperty
    : convertPropertyToMode(baseProperty, 'owning')

  return {
    kind,
    propertyId: baseProperty.id,
    name: baseProperty.name,
    activeMode: baseProperty.mode,
    inputsByMode: {
      buying: cloneInputs(buyingDraft.inputs),
      owning: cloneInputs(owningDraft.inputs)
    },
    isDirty: false
  }
}

function getDraftProperty() {
  if (!draftSession) return null
  return {
    id: draftSession.kind === 'create' ? DRAFT_ID : draftSession.propertyId,
    name: draftSession.name,
    mode: draftSession.activeMode,
    inputs: cloneInputs(draftSession.inputsByMode[draftSession.activeMode])
  }
}

function getDisplayedProperty() {
  return getDraftProperty() ?? getActiveProperty()
}

function getCalculationProperties() {
  const { properties } = getState()
  const draftProperty = getDraftProperty()
  if (!draftProperty) {
    return {
      activeId: getState().activeId,
      calcProperties: properties,
      draftProperty: null
    }
  }

  return {
    activeId: draftProperty.id,
    calcProperties: draftSession.kind === 'create'
      ? [...properties, draftProperty]
      : properties.map(property => (property.id === draftProperty.id ? draftProperty : property)),
    draftProperty
  }
}

function setPropertyFormEditing(isEditing) {
  document.querySelectorAll('#property-form-container input, #property-form-container select').forEach(el => {
    if (el.closest('.sliders-section')) {
      el.disabled = false
      return
    }
    el.disabled = !isEditing
  })
  document.querySelectorAll('#property-form-container .mode-btn').forEach(el => {
    el.disabled = !isEditing
  })
}

function isLeverControl(el) {
  return Boolean(el?.closest('.sliders-section'))
}

function renderPropertyPanel() {
  const property = getDisplayedProperty()
  if (!property) return

  const container = document.getElementById('property-form-container')
  const kicker = document.getElementById('property-panel-kicker')
  const title = document.getElementById('property-panel-title')
  const subtitle = document.getElementById('property-panel-subtitle')
  const note = document.getElementById('property-draft-note')
  const editBtn = document.getElementById('btn-edit-property')
  const saveBtn = document.getElementById('btn-save-property')
  const cancelBtn = document.getElementById('btn-cancel-property')

  renderPropertyForm(property)

  const isDraft = Boolean(draftSession)
  container.dataset.mode = property.mode
  container.dataset.editing = isDraft ? 'true' : 'false'
  setPropertyFormEditing(isDraft)

  if (draftSession?.kind === 'create') {
    kicker.textContent = 'Adding property'
    title.textContent = property.name || 'New property'
    subtitle.textContent = 'This draft is not saved yet. Adjust the assumptions, preview the outcomes, then save it.'
    note.hidden = false
    note.textContent = 'You are previewing a new property draft. Save will add it to the portfolio, and Cancel will discard it.'
  } else if (draftSession?.kind === 'edit') {
    kicker.textContent = 'Editing property'
    title.textContent = property.name || 'Untitled property'
    subtitle.textContent = 'Changes stay in this draft until you save them.'
    note.hidden = false
    note.textContent = 'Buying now and Already own are draft-only here, so you can switch and compare inputs without overwriting the saved property until Save.'
  } else {
    kicker.textContent = 'Viewing property'
    title.textContent = property.name || 'Untitled property'
    subtitle.textContent = 'Existing properties are read-only until you click Edit.'
    note.hidden = true
    note.textContent = ''
  }

  editBtn.hidden = isDraft
  saveBtn.hidden = !isDraft
  cancelBtn.hidden = !isDraft
}

function renderActivePropertyTabs() {
  const property = getDisplayedProperty()
  if (!property) return

  const globalInputs = getState().globalInputs
  const result = resultsCache[property.id]
  if (!result) return

  const inp = { ...property.inputs, ...globalInputs }
  renderCashFlow(result, inp, property.name)
  renderSale(result, inp, globalInputs, property.name)
  renderReturns(result, inp, globalInputs, property.name)
}

function recalcAll() {
  const { globalInputs, properties } = getState()
  const { activeId, calcProperties, draftProperty } = getCalculationProperties()

  if (calcProperties.length === 0) {
    resultsCache = {}
    renderPortfolio(null, [], [], selectProperty)
    renderPropertyList([], null, {}, {})
    return
  }

  const { propertyResults, portfolio } = calculatePortfolio(calcProperties, globalInputs)
  resultsCache = {}
  calcProperties.forEach((property, index) => {
    resultsCache[property.id] = propertyResults[index]
  })

  renderPropertyList(properties, activeId, resultsCache, {
    draftProperty,
    draftKind: draftSession?.kind ?? null
  })
  renderPortfolio(portfolio, propertyResults, calcProperties, selectProperty)
  renderActivePropertyTabs()
}

function activateTab(tabName) {
  document.querySelectorAll('.tab').forEach(tab => tab.classList.toggle('active', tab.dataset.tab === tabName))
  document.querySelectorAll('.tab-panel').forEach(panel => panel.classList.toggle('active', panel.id === 'tab-' + tabName))
}

function syncCurrentDraftFromForm(markDirty = true) {
  if (!draftSession) return

  const { mode, ...inputs } = gatherPropertyForm()
  draftSession.name = document.getElementById('propertyName')?.value ?? draftSession.name
  draftSession.activeMode = mode
  draftSession.inputsByMode[mode] = inputs
  if (markDirty) draftSession.isDirty = true
}

function syncActivePropertyFromForm() {
  if (draftSession) return

  const property = getActiveProperty()
  if (!property) return

  const { mode: _mode, ...inputs } = gatherPropertyForm()
  updatePropertyInputs(property.id, inputs)
}

function syncGlobalInputs() {
  updateGlobalInputs(gatherGlobalInputs())
}

function clearScheduledRecalc() {
  clearTimeout(recalcTimer)
  recalcTimer = null
}

function scheduleRecalc() {
  clearScheduledRecalc()
  recalcTimer = setTimeout(() => {
    syncGlobalInputs()
    if (draftSession) {
      syncCurrentDraftFromForm()
    } else {
      syncActivePropertyFromForm()
    }
    recalcAll()
  }, 30)
}

function refreshAutoStampDuty() {
  const property = getDisplayedProperty()
  if (!property || property.mode !== 'buying') return

  const state = document.getElementById('state')?.value
  const price = parseFloat(document.getElementById('purchasePrice')?.value) || 0
  if (!state || !price) return

  const auto = Math.round(calcStampDuty(state, price))
  const el = document.getElementById('stampDuty')
  if (el) el.value = auto

  if (draftSession) {
    draftSession.inputsByMode.buying = {
      ...draftSession.inputsByMode.buying,
      stampDuty: auto
    }
    draftSession.isDirty = true
  }
}

function ensureDraftCanBeDiscarded() {
  if (!draftSession || !draftSession.isDirty) return true
  return window.confirm('Discard unsaved property changes?')
}

function openDraft(kind, baseProperty = null) {
  if (!ensureDraftCanBeDiscarded()) return
  clearScheduledRecalc()
  draftSession = buildDraftSession(kind, baseProperty)
  renderPropertyPanel()
  recalcAll()
  activateTab('cashflow')
}

function saveDraft() {
  if (!draftSession) return

  clearScheduledRecalc()
  syncCurrentDraftFromForm(false)
  const property = getDraftProperty()
  if (!property) return

  if (draftSession.kind === 'create') {
    addPropertyFromDraft(property)
  } else {
    replaceProperty(draftSession.propertyId, property)
  }

  draftSession = null
  renderPropertyPanel()
  recalcAll()
  activateTab('cashflow')
}

function cancelDraft() {
  if (!draftSession) return
  clearScheduledRecalc()
  draftSession = null
  renderPropertyPanel()
  recalcAll()
}

function selectProperty(id) {
  if (draftSession && id === getDraftProperty()?.id) return
  if (!ensureDraftCanBeDiscarded()) return

  clearScheduledRecalc()
  draftSession = null
  setActiveId(id)
  renderPropertyPanel()
  recalcAll()
  activateTab('cashflow')
}

function syncSlider(el) {
  if (el.id === 'interestRate') {
    const range = document.getElementById('s-interestRate')
    if (range) range.value = el.value
  }

  const sliderMap = {
    's-interestRate': ['interestRate', 'v-interestRate', value => value.toFixed(2) + '%'],
    's-capitalGrowth': [null, 'v-capitalGrowth', value => value.toFixed(1) + '%'],
    's-rentGrowth': [null, 'v-rentGrowth', value => value.toFixed(1) + '%'],
    's-vacancyWeeks': [null, 'v-vacancyWeeks', value => value],
    's-years': [null, 'v-years', value => value]
  }

  if (!sliderMap[el.id]) return
  const [syncId, displayId, formatValue] = sliderMap[el.id]
  const value = parseFloat(el.value)
  if (displayId) {
    const display = document.getElementById(displayId)
    if (display) display.textContent = formatValue(value)
  }
  if (syncId) {
    const synced = document.getElementById(syncId)
    if (synced) synced.value = value
  }
}

function init() {
  loadFromStorage()

  const { globalInputs } = getState()
  renderGlobalInputs(globalInputs)
  renderPropertyPanel()
  recalcAll()
  wireEvents()
}

function wireEvents() {
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab))
  })

  document.getElementById('btn-add-property').addEventListener('click', () => {
    openDraft('create')
  })

  document.getElementById('btn-edit-property').addEventListener('click', () => {
    const property = getActiveProperty()
    if (!property) return
    openDraft('edit', property)
  })

  document.getElementById('btn-save-property').addEventListener('click', saveDraft)
  document.getElementById('btn-cancel-property').addEventListener('click', cancelDraft)

  document.getElementById('property-list').addEventListener('click', event => {
    const deleteBtn = event.target.closest('.pill-delete')
    if (deleteBtn) {
      event.stopPropagation()
      if (!ensureDraftCanBeDiscarded()) return
      const id = deleteBtn.dataset.id
      if (getState().properties.length <= 1) return
      clearScheduledRecalc()
      draftSession = null
      removeProperty(id)
      renderPropertyPanel()
      recalcAll()
      return
    }

    const pill = event.target.closest('.property-pill')
    if (pill) selectProperty(pill.dataset.id)
  })

  document.getElementById('property-form-container').addEventListener('click', event => {
    const btn = event.target.closest('.mode-btn')
    if (!btn || !draftSession) return
    const newMode = btn.dataset.mode
    if (draftSession.activeMode === newMode) return

    clearScheduledRecalc()
    syncCurrentDraftFromForm(false)
    draftSession.activeMode = newMode
    draftSession.isDirty = true
    renderPropertyPanel()
    recalcAll()
  })

  document.getElementById('propertyName').addEventListener('input', event => {
    if (!draftSession) return
    draftSession.name = event.target.value
    draftSession.isDirty = true
    const { activeId, draftProperty } = getCalculationProperties()
    renderPropertyList(getState().properties, activeId, resultsCache, {
      draftProperty,
      draftKind: draftSession.kind
    })
    renderActivePropertyTabs()
  })

  document.getElementById('state').addEventListener('change', () => {
    if (!draftSession) return
    refreshAutoStampDuty()
    scheduleRecalc()
  })
  document.getElementById('purchasePrice').addEventListener('input', () => {
    if (!draftSession) return
    refreshAutoStampDuty()
    scheduleRecalc()
  })

  const globalIds = [
    'salary',
    'salaryGrowth',
    'livingExpenses',
    'livingExpenseInflation',
    'cgtDiscount',
    'etfDistYield',
    'etfCapitalGrowth',
    'etfDrawdownPct'
  ]
  globalIds.forEach(id => {
    const el = document.getElementById(id)
    if (!el) return
    el.addEventListener('input', scheduleRecalc)
    el.addEventListener('change', scheduleRecalc)
  })

  const formContainer = document.getElementById('property-form-container')
  const skipIds = new Set(['propertyName'])
  formContainer.addEventListener('input', event => {
    if (skipIds.has(event.target.id)) return
    if (!draftSession && !isLeverControl(event.target)) return
    if (event.target.id === 'state' || event.target.id === 'purchasePrice') return
    syncSlider(event.target)
    scheduleRecalc()
  })
  formContainer.addEventListener('change', event => {
    if (skipIds.has(event.target.id)) return
    if (!draftSession && !isLeverControl(event.target)) return
    if (event.target.id === 'state' || event.target.id === 'purchasePrice') return
    scheduleRecalc()
  })
}

init()
