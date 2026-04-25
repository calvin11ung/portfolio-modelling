import { totalTax } from './tax.js'
import { calcLandTax, describeLandTaxPosition } from './landTax.js'
import { estimateLMI } from './lmi.js'
import { amortiseLoan } from './loan.js'
import { calcIRR } from './irr.js'
import { resolvePropertyCgtDiscount } from './cgt.js'
import { projectHouseholdLivingExpenses, projectPersonSalary } from './profile.js'

function growthFactor(ratePct = 0, yearIndex = 1) {
  return Math.pow(1 + ratePct / 100, Math.max(0, yearIndex - 1))
}

function projectAssetValue(startValue, ratePct, elapsedYears) {
  return startValue * Math.pow(1 + ratePct / 100, Math.max(0, elapsedYears))
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0)
}

function usesHouseholdOffset(strategyType) {
  return strategyType !== 'etf'
}

function isBuyIpStrategy(strategyType) {
  return strategyType === 'partner-buy-ip'
    || strategyType === 'partner-buy-ip-etf'
    || strategyType === 'you-buy-ip'
    || strategyType === 'you-buy-ip-etf'
    || strategyType === 'both-buy-ip'
    || strategyType === 'both-buy-ip-etf'
}

function isBuyIpEtfStrategy(strategyType) {
  return strategyType === 'partner-buy-ip-etf'
    || strategyType === 'you-buy-ip-etf'
    || strategyType === 'both-buy-ip-etf'
}

function routesSurplusToEtf(strategyType, year, lastBuyYear = null) {
  if (strategyType === 'etf') return true
  if (!isBuyIpEtfStrategy(strategyType)) return false
  return lastBuyYear != null && year >= lastBuyYear
}

function usesOffsetInYear(strategyType, year, lastBuyYear = null) {
  if (strategyType === 'etf') return false
  if (!isBuyIpEtfStrategy(strategyType)) return true
  return lastBuyYear == null ? false : year < lastBuyYear
}

function strategyScopeMatches(scope, strategyType) {
  if (scope === 'partner-buy-ip-only') {
    return strategyType === 'partner-buy-ip'
      || strategyType === 'partner-buy-ip-etf'
      || strategyType === 'both-buy-ip'
      || strategyType === 'both-buy-ip-etf'
  }
  if (scope === 'you-buy-ip-only') {
    return strategyType === 'you-buy-ip'
      || strategyType === 'you-buy-ip-etf'
      || strategyType === 'both-buy-ip'
      || strategyType === 'both-buy-ip-etf'
  }
  if (scope === 'new-ip-only') {
    return strategyType === 'partner-buy-ip'
      || strategyType === 'partner-buy-ip-etf'
      || strategyType === 'both-buy-ip'
      || strategyType === 'both-buy-ip-etf'
  }
  return true
}

function getRemainingLoanTermAtYear(projectedProperty, year, currentYear) {
  const { property, startYear } = projectedProperty
  const inp = property.inputs
  if (property.mode === 'owning') {
    return Math.max(1, (inp.remainingLoanTerm ?? 1) - Math.max(0, year - currentYear))
  }
  return Math.max(1, (inp.loanTerm ?? 1) - Math.max(0, year - startYear))
}

function buildLoanOverlay({
  principal,
  annualRatePct,
  termYears,
  loanType,
  ioYears,
  startYear,
  analysisEndYear
}) {
  if (principal <= 0 || startYear > analysisEndYear) return {}

  const loanYears = amortiseLoan({
    principal,
    annualRate: annualRatePct / 100,
    termYears,
    type: loanType,
    ioYears,
    projectionYears: analysisEndYear - startYear + 1
  })

  const overlay = {}
  for (let year = startYear; year <= analysisEndYear; year += 1) {
    const localYear = year - startYear + 1
    const loanEntry = loanYears[localYear - 1] ?? { interest: 0, principal: 0, balance: 0 }
    const previousLoanEntry = loanYears[localYear - 2] ?? null
    overlay[year] = {
      yearStartBalance: previousLoanEntry?.balance ?? principal,
      interest: loanEntry.interest,
      principal: loanEntry.principal,
      balance: loanEntry.balance
    }
  }

  return overlay
}

function sumLoanOverlayForYear(overlays, year) {
  return (overlays ?? []).reduce((total, overlay) => {
    const yearEntry = overlay[year]
    if (!yearEntry) return total
    return {
      yearStartBalance: total.yearStartBalance + (yearEntry.yearStartBalance ?? 0),
      interest: total.interest + (yearEntry.interest ?? 0),
      principal: total.principal + (yearEntry.principal ?? 0),
      balance: total.balance + (yearEntry.balance ?? 0)
    }
  }, {
    yearStartBalance: 0,
    interest: 0,
    principal: 0,
    balance: 0
  })
}

function annualLoanPayment(principal, annualRatePct, termYears) {
  if (principal <= 0) return 0
  const yearOne = amortiseLoan({
    principal,
    annualRate: annualRatePct / 100,
    termYears,
    type: 'PI',
    ioYears: 0,
    projectionYears: 1
  })[0]
  return (yearOne?.interest ?? 0) + (yearOne?.principal ?? 0)
}

function selectEtfOwner(people) {
  return people.find(person => person.id === 'partner') ?? people[0] ?? null
}

function findPersonProfile(row, personId) {
  return row?.people?.find(profile => profile.id === personId) ?? null
}

function estimateEtfLiquidation({
  saleAmount,
  etfBalance,
  etfCostBase,
  ownerTaxableIncome,
  purchaseHorizonYears,
  cgtDiscount
}) {
  const grossSaleAmount = Math.max(0, Math.min(saleAmount, etfBalance))
  if (grossSaleAmount <= 0 || etfBalance <= 0) {
    return {
      grossSaleAmount: 0,
      soldCostBase: 0,
      realizedGain: 0,
      discountedGain: 0,
      tax: 0,
      net: 0,
      remainingBalance: Math.max(0, etfBalance),
      remainingCostBase: Math.max(0, etfCostBase)
    }
  }

  const soldCostBase = Math.min(etfCostBase, etfCostBase * (grossSaleAmount / etfBalance))
  const realizedGain = Math.max(0, grossSaleAmount - soldCostBase)
  const discountedGain = purchaseHorizonYears >= 1
    ? realizedGain * (1 - cgtDiscount)
    : realizedGain
  const tax = totalTax(ownerTaxableIncome + discountedGain) - totalTax(ownerTaxableIncome)
  const net = Math.max(0, grossSaleAmount - tax)

  return {
    grossSaleAmount,
    soldCostBase,
    realizedGain,
    discountedGain,
    tax,
    net,
    remainingBalance: Math.max(0, etfBalance - grossSaleAmount),
    remainingCostBase: Math.max(0, etfCostBase - soldCostBase)
  }
}

function findEtfSaleForTargetNet({
  targetNet,
  etfBalance,
  etfCostBase,
  ownerTaxableIncome,
  purchaseHorizonYears,
  cgtDiscount
}) {
  const fullOutcome = estimateEtfLiquidation({
    saleAmount: etfBalance,
    etfBalance,
    etfCostBase,
    ownerTaxableIncome,
    purchaseHorizonYears,
    cgtDiscount
  })

  if (targetNet <= 0) {
    return {
      targetNet: 0,
      ...estimateEtfLiquidation({
        saleAmount: 0,
        etfBalance,
        etfCostBase,
        ownerTaxableIncome,
        purchaseHorizonYears,
        cgtDiscount
      }),
      maxNet: fullOutcome.net
    }
  }

  if (fullOutcome.net <= targetNet) {
    return {
      targetNet,
      ...fullOutcome,
      maxNet: fullOutcome.net
    }
  }

  let low = 0
  let high = etfBalance
  for (let index = 0; index < 60; index += 1) {
    const mid = (low + high) / 2
    const outcome = estimateEtfLiquidation({
      saleAmount: mid,
      etfBalance,
      etfCostBase,
      ownerTaxableIncome,
      purchaseHorizonYears,
      cgtDiscount
    })
    if (outcome.net >= targetNet) {
      high = mid
    } else {
      low = mid
    }
  }

  return {
    targetNet,
    ...estimateEtfLiquidation({
      saleAmount: high,
      etfBalance,
      etfCostBase,
      ownerTaxableIncome,
      purchaseHorizonYears,
      cgtDiscount
    }),
    maxNet: fullOutcome.net
  }
}

function projectRetainedEtfBalance({
  startingBalance,
  startingCostBase,
  annualRows,
  startYear,
  endYear,
  ownerId,
  householdGoal
}) {
  let balance = Math.max(0, startingBalance)
  let costBase = Math.max(0, startingCostBase)

  if (balance <= 0 || !ownerId) return 0

  annualRows
    .filter(row => row.year > startYear && row.year <= endYear)
    .forEach(row => {
      if (balance <= 0) return
      const distribution = balance * householdGoal.etfDistYield / 100
      const ownerProfile = findPersonProfile(row, ownerId)
      const ownerTaxableIncome = ownerProfile
        ? ownerProfile.salary + ownerProfile.operatingTaxable + ownerProfile.saleGain
        : 0
      const distTax = totalTax(ownerTaxableIncome + distribution) - totalTax(ownerTaxableIncome)
      const afterTaxDist = distribution - distTax
      balance += afterTaxDist
      costBase += afterTaxDist
      balance *= 1 + householdGoal.etfCapitalGrowth / 100
    })

  return balance
}

function buildProjectedProperty(property, currentYear, analysisEndYear) {
  const inp = property.inputs
  const startYear = property.mode === 'buying'
    ? Math.max(currentYear, parseInt(inp.purchaseYear ?? currentYear, 10))
    : currentYear

  let stampDuty = 0
  let deposit = 0
  let loanAmount = 0
  let lmi = 0
  let upfrontCosts = 0
  let totalCashIn = 0
  let projectionStart = 0

  if (property.mode === 'owning') {
    loanAmount = inp.currentLoanBalance
    projectionStart = inp.currentValue
  } else {
    deposit = inp.purchasePrice * inp.depositPct / 100
    loanAmount = inp.purchasePrice - deposit
    lmi = estimateLMI(loanAmount, inp.depositPct)
    stampDuty = inp.stampDuty
    upfrontCosts = stampDuty + inp.legals + inp.inspections + inp.buyersAgentFees + lmi
    totalCashIn = deposit + upfrontCosts
    projectionStart = inp.purchasePrice
  }

  const loanTerm = property.mode === 'owning' ? inp.remainingLoanTerm : inp.loanTerm
  const projectionYears = Math.max(0, analysisEndYear - startYear + 1)
  const loanYears = amortiseLoan({
    principal: loanAmount,
    annualRate: inp.interestRate / 100,
    termYears: loanTerm,
    type: inp.loanType,
    ioYears: inp.ioYears,
    projectionYears
  })

  const buildingAge = Math.max(0, currentYear - inp.yearBuilt)
  const div43RemainingYears = inp.yearBuilt >= 1987 ? Math.max(0, 40 - buildingAge) : 0

  let cumulativeDiv43 = 0
  let div40Remaining = inp.propertyType === 'new' ? inp.div40Value : 0
  const annual = {}

  for (let year = startYear; year <= analysisEndYear; year++) {
    const localYear = year - startYear + 1
    const rentAnnual = inp.weeklyRent * (52 - inp.vacancyWeeks) * growthFactor(inp.rentGrowth, localYear)
    const propertyValue = projectAssetValue(projectionStart, inp.capitalGrowth, localYear - 1)
    const landValue = projectAssetValue(inp.landValue, inp.capitalGrowth, localYear - 1)
    const expenseFactor = growthFactor(inp.expenseInflation, localYear)
    const pm = rentAnnual * inp.pmPct / 100
    const otherExpenses = (inp.council + inp.strata + inp.insurance + inp.maintenance) * expenseFactor
    const landTax = calcLandTax(inp.state, landValue)
    const landTaxPosition = describeLandTaxPosition(inp.state, landValue)
    const totalExpenses = pm + otherExpenses + landTax

    const loanEntry = loanYears[localYear - 1] ?? { interest: 0, principal: 0, balance: 0 }
    const previousLoanEntry = loanYears[localYear - 2] ?? null
    const yearStartBalance = previousLoanEntry?.balance ?? loanAmount
    const div43Annual = localYear <= div43RemainingYears ? inp.div43Value * 0.025 : 0
    const div40Annual = div40Remaining * inp.div40Rate / 100
    div40Remaining -= div40Annual
    cumulativeDiv43 += div43Annual

    annual[year] = {
      year,
      localYear,
      rent: rentAnnual,
      expenses: totalExpenses,
      landTax,
      landTaxPosition,
      yearStartBalance,
      interest: loanEntry.interest,
      principal: loanEntry.principal,
      loanBalance: loanEntry.balance,
      propertyValue,
      equity: propertyValue - loanEntry.balance,
      deprec: div43Annual + div40Annual,
      propertyTaxable: rentAnnual - totalExpenses - loanEntry.interest - div43Annual - div40Annual,
      pretaxCashFlow: rentAnnual - totalExpenses - loanEntry.interest - loanEntry.principal,
      cumulativeDiv43
    }
  }

  return {
    property,
    startYear,
    projectionStart,
    upfront: {
      stampDuty,
      deposit,
      lmi,
      legals: property.mode === 'owning' ? 0 : (inp.legals ?? 0),
      inspections: property.mode === 'owning' ? 0 : (inp.inspections ?? 0),
      buyersAgentFees: property.mode === 'owning' ? 0 : (inp.buyersAgentFees ?? 0),
      upfrontCosts,
      totalCashIn,
      loanAmount
    },
    annual
  }
}

function allocateOffsetAcrossProperties(activeEntries, availableOffset) {
  const allocations = {}
  let remainingOffset = Math.max(0, availableOffset)

  const eligibleEntries = activeEntries
    .filter(({ projected, entry }) => projected.property.inputs.useOffsetStrategy && entry.yearStartBalance > 0)
    .sort((a, b) => (b.projected.property.inputs.interestRate ?? 0) - (a.projected.property.inputs.interestRate ?? 0))

  eligibleEntries.forEach(({ projected, entry }) => {
    if (remainingOffset <= 0) {
      allocations[projected.property.id] = 0
      return
    }
    const applied = Math.min(remainingOffset, entry.yearStartBalance)
    allocations[projected.property.id] = applied
    remainingOffset -= applied
  })

  return allocations
}

function buildSaleSummary(projectedProperty, saleYear, householdCgtDiscount) {
  const entry = projectedProperty.annual[saleYear]
  if (!entry) return null

  const property = projectedProperty.property
  const inp = property.inputs
  const cgtDiscount = resolvePropertyCgtDiscount(inp.cgtDiscountOverride, householdCgtDiscount)
  const saleValue = entry.propertyValue
  const sellingCosts = saleValue * inp.sellingCostsPct / 100
  const grossProceeds = saleValue - sellingCosts - entry.loanBalance
  const costBase = property.mode === 'owning'
    ? inp.purchasePrice + (inp.historicStampDuty ?? 0) + (inp.historicLegals ?? 0) + (inp.capitalImprovements ?? 0) - entry.cumulativeDiv43
    : inp.purchasePrice + projectedProperty.upfront.upfrontCosts - entry.cumulativeDiv43
  const capitalGain = saleValue - sellingCosts - costBase
  const eligibleForDiscount = saleYear - projectedProperty.startYear >= 1
  const discountedGain = eligibleForDiscount && capitalGain > 0
    ? capitalGain * (1 - cgtDiscount)
    : Math.max(0, capitalGain)

  return {
    saleYear,
    cgtDiscountApplied: cgtDiscount,
    saleValue,
    sellingCosts,
    grossProceeds,
    costBase,
    capitalGain,
    discountedGain,
    loanPayout: entry.loanBalance
  }
}

function getCaseProperties(strategyCase, projectedProperties) {
  return projectedProperties.filter(projected => {
    const scope = projected.property.inputs.strategyScope ?? 'all'
    return strategyScopeMatches(scope, strategyCase.strategyType)
  })
}

function getSaleYears(strategyCase, includedProperties) {
  if (strategyCase.strategyType !== 'sell-ip') return {}
  const saleYears = {}
  includedProperties.forEach(projected => {
    if (!projected.property.inputs.sellInSellStrategy) return
    saleYears[projected.property.id] = strategyCase.targetYear
  })
  return saleYears
}

function buildPropertyActions(includedProperties, saleYears, peopleById) {
  return includedProperties.map(projected => {
    const owner = peopleById[projected.property.inputs.ownerId]
    const saleYear = saleYears[projected.property.id] ?? null
    const defaultAction = projected.property.mode === 'buying'
      ? `Buy in ${projected.startYear}`
      : 'Hold'
    return {
      propertyId: projected.property.id,
      name: projected.property.name,
      owner: owner?.name ?? projected.property.inputs.ownerId,
      mode: projected.property.mode,
      strategyScope: projected.property.inputs.strategyScope,
      action: saleYear ? `Sell in ${saleYear}` : defaultAction,
      saleYear
    }
  })
}

function clonePersonProfile(profile) {
  return {
    id: profile.id,
    name: profile.name,
    salary: profile.salary,
    baseTax: profile.baseTax,
    afterTaxSalary: profile.afterTaxSalary,
    operatingTaxable: profile.operatingTaxable,
    saleGain: profile.saleGain,
    operatingTaxEffect: profile.operatingTaxEffect,
    saleTax: profile.saleTax
  }
}

function evaluateCase(strategyCase, householdGoal, people, projectedProperties) {
  const currentYear = householdGoal.currentYear
  const analysisEndYear = Math.max(householdGoal.targetYearLong + 5, strategyCase.targetYear + 5)
  const years = Array.from({ length: analysisEndYear - currentYear + 1 }, (_, index) => currentYear + index)
  const includedProperties = getCaseProperties(strategyCase, projectedProperties)
  const offsetTrackedPropertyCount = includedProperties.filter(projected => projected.property.inputs.useOffsetStrategy).length
  const peopleById = Object.fromEntries(people.map(person => [person.id, person]))
  const saleYears = getSaleYears(strategyCase, includedProperties)
  const saleSummaries = {}
  Object.entries(saleYears).forEach(([propertyId, saleYear]) => {
    const projected = includedProperties.find(item => item.property.id === propertyId)
    if (projected) saleSummaries[propertyId] = buildSaleSummary(projected, saleYear, householdGoal.cgtDiscount)
  })
  const buyYears = includedProperties
    .filter(projected => projected.property.mode === 'buying')
    .map(projected => projected.startYear)
  const lastBuyYear = buyYears.length > 0 ? Math.max(...buyYears) : null

  const startingLiquidCapital = Math.max(0, householdGoal.startingLiquidCapital ?? 0)
  const redrawLoanOverlaysByProperty = {}
  let liquidCash = strategyCase.strategyType === 'etf' ? 0 : startingLiquidCapital
  let etfBalance = strategyCase.strategyType === 'etf' ? startingLiquidCapital : 0
  let etfCostBase = etfBalance
  const etfOwner = selectEtfOwner(people)
  const propertyCashflowById = {}
  const capitalCallsById = {}
  const annualRows = []
  const saleTaxByProperty = {}
  const propertyTaxBenefits = {}
  const propertyFinalYear = {}
  const offsetInterestSavedByProperty = {}
  const redrawFundingByProperty = {}

  const buildCaseEntry = (projected, year) => {
    const baseEntry = projected.annual[year]
    if (!baseEntry) return null
    const redrawOverlay = sumLoanOverlayForYear(redrawLoanOverlaysByProperty[projected.property.id], year)
    const loanBalance = baseEntry.loanBalance + redrawOverlay.balance
    const yearStartBalance = baseEntry.yearStartBalance + redrawOverlay.yearStartBalance
    const interest = baseEntry.interest + redrawOverlay.interest
    const principal = baseEntry.principal + redrawOverlay.principal

    return {
      ...baseEntry,
      redrawYearStartBalance: redrawOverlay.yearStartBalance,
      redrawInterest: redrawOverlay.interest,
      redrawPrincipal: redrawOverlay.principal,
      redrawBalance: redrawOverlay.balance,
      yearStartBalance,
      interest,
      principal,
      loanBalance,
      equity: baseEntry.propertyValue - loanBalance,
      propertyTaxable: baseEntry.rent - baseEntry.expenses - interest - baseEntry.deprec,
      pretaxCashFlow: baseEntry.rent - baseEntry.expenses - interest - principal
    }
  }

  years.forEach(year => {
    const relativeYear = year - currentYear + 1
    const livingExpenses = projectHouseholdLivingExpenses(householdGoal, relativeYear)
    let purchaseCostCapitalCalls = 0
    let redrawCapacityTotal = 0
    let redrawUsedTotal = 0
    let redrawShortfallTotal = 0
    let liquidCapitalShortfallTotal = 0

    if (isBuyIpStrategy(strategyCase.strategyType)) {
      includedProperties
        .filter(projected => projected.property.mode === 'buying' && projected.startYear === year)
        .forEach(projected => {
          const depositRequired = projected.upfront.deposit ?? 0
          const nonDepositCosts = projected.upfront.upfrontCosts ?? 0
          const sourcePropertyId = projected.property.inputs.fundingSourcePropertyId ?? ''
          const sourceProjected = includedProperties.find(item => item.property.id === sourcePropertyId) ?? null
          const sourceEntry = sourceProjected ? buildCaseEntry(sourceProjected, year) : null
          const maxRedrawLvr = sourceProjected?.property.inputs.maxRedrawLvr ?? 0
          const maxDebtAllowed = sourceEntry ? sourceEntry.propertyValue * maxRedrawLvr / 100 : 0
          const availableRedrawCapacity = sourceEntry
            ? Math.max(0, maxDebtAllowed - sourceEntry.yearStartBalance)
            : 0
          const redrawUsed = Math.min(depositRequired, availableRedrawCapacity)
          const redrawShortfall = Math.max(0, depositRequired - redrawUsed)
          const availableLiquidCapital = Math.max(0, liquidCash - purchaseCostCapitalCalls)
          const liquidCapitalShortfall = Math.max(0, nonDepositCosts - availableLiquidCapital)

          if (sourceProjected && redrawUsed > 0) {
            const overlay = buildLoanOverlay({
              principal: redrawUsed,
              annualRatePct: sourceProjected.property.inputs.interestRate ?? 0,
              termYears: getRemainingLoanTermAtYear(sourceProjected, year, currentYear),
              loanType: sourceProjected.property.inputs.loanType ?? 'PI',
              ioYears: sourceProjected.property.inputs.ioYears ?? 0,
              startYear: year,
              analysisEndYear
            })
            redrawLoanOverlaysByProperty[sourceProjected.property.id] = [
              ...(redrawLoanOverlaysByProperty[sourceProjected.property.id] ?? []),
              overlay
            ]
          }

          purchaseCostCapitalCalls += nonDepositCosts
          redrawCapacityTotal += availableRedrawCapacity
          redrawUsedTotal += redrawUsed
          redrawShortfallTotal += redrawShortfall
          liquidCapitalShortfallTotal += liquidCapitalShortfall
          redrawFundingByProperty[projected.property.id] = {
            propertyId: projected.property.id,
            purchaseYear: year,
            depositRequired,
            nonDepositCosts,
            requiredRedraw: depositRequired,
            availableRedrawCapacity,
            redrawUsed,
            redrawShortfall,
            liquidCapitalShortfall,
            sourcePropertyId,
            sourcePropertyName: sourceProjected?.property.name ?? '',
            maxRedrawLvr
          }
        })
    }

    const availableOffsetCash = Math.max(0, liquidCash - purchaseCostCapitalCalls)
    const activeEntries = includedProperties.flatMap(projected => {
      if (projected.startYear > year) return []
      const saleYear = saleYears[projected.property.id]
      if (saleYear && year > saleYear) return []
      const entry = buildCaseEntry(projected, year)
      return entry ? [{ projected, entry, saleYear }] : []
    })

    const personOperatingTaxables = Object.fromEntries(people.map(person => [person.id, 0]))
    const offsetAllocations = usesOffsetInYear(strategyCase.strategyType, year, lastBuyYear)
      ? allocateOffsetAcrossProperties(activeEntries, availableOffsetCash)
      : {}
    activeEntries.forEach(({ projected, entry }) => {
      const offsetApplied = offsetAllocations[projected.property.id] ?? 0
      const effectiveBalanceRatio = entry.yearStartBalance > 0
        ? Math.max(0, entry.yearStartBalance - offsetApplied) / entry.yearStartBalance
        : 0
      const adjustedInterest = entry.interest * effectiveBalanceRatio
      const adjustedTaxable = entry.rent - entry.expenses - adjustedInterest - entry.deprec
      personOperatingTaxables[projected.property.inputs.ownerId] += adjustedTaxable
    })

    const personSaleGains = Object.fromEntries(people.map(person => [person.id, 0]))
    activeEntries.forEach(({ projected, saleYear }) => {
      if (saleYear !== year) return
      const saleSummary = saleSummaries[projected.property.id]
      personSaleGains[projected.property.inputs.ownerId] += saleSummary?.discountedGain ?? 0
    })

    const personProfiles = people.map(person => {
      const hasSaleThisYear = personSaleGains[person.id] > 0
      const salary = projectPersonSalary(person, relativeYear, {
        saleYear: hasSaleThisYear ? relativeYear : null,
        saleMode: hasSaleThisYear ? person.sellIncomeMode : 'normal'
      })
      const baseTax = totalTax(salary)
      const withProperties = totalTax(salary + personOperatingTaxables[person.id])
      const withSales = totalTax(salary + personOperatingTaxables[person.id] + personSaleGains[person.id])
      return {
        id: person.id,
        name: person.name,
        salary,
        baseTax,
        afterTaxSalary: salary - baseTax,
        operatingTaxable: personOperatingTaxables[person.id],
        saleGain: personSaleGains[person.id],
        operatingTaxEffect: baseTax - withProperties,
        saleTax: withSales - withProperties
      }
    })

    const peopleMap = Object.fromEntries(personProfiles.map(profile => [profile.id, profile]))
    let propertyCashflowTotal = 0
    let saleProceedsTotal = 0
    let capitalCallsTotal = 0
    let propertyTaxEffectTotal = 0
    let saleTaxTotal = 0
    let offsetInterestSavedTotal = 0
    const propertyDetails = []

    activeEntries.forEach(({ projected, entry, saleYear }) => {
      const ownerId = projected.property.inputs.ownerId
      const ownerProfile = peopleMap[ownerId]
      const ownerEntries = activeEntries.filter(item => item.projected.property.inputs.ownerId === ownerId)
      const ownerTaxable = ownerEntries.reduce((total, item) => {
        const offsetApplied = offsetAllocations[item.projected.property.id] ?? 0
        const effectiveBalanceRatio = item.entry.yearStartBalance > 0
          ? Math.max(0, item.entry.yearStartBalance - offsetApplied) / item.entry.yearStartBalance
          : 0
        const adjustedInterest = item.entry.interest * effectiveBalanceRatio
        const adjustedTaxable = item.entry.rent - item.entry.expenses - adjustedInterest - item.entry.deprec
        return total + adjustedTaxable
      }, 0)
      const ownerSaleGain = ownerEntries
        .filter(item => item.saleYear === year)
        .reduce((total, item) => total + (saleSummaries[item.projected.property.id]?.discountedGain ?? 0), 0)

      const offsetApplied = offsetAllocations[projected.property.id] ?? 0
      const effectiveBalanceRatio = entry.yearStartBalance > 0
        ? Math.max(0, entry.yearStartBalance - offsetApplied) / entry.yearStartBalance
        : 0
      const adjustedInterest = entry.interest * effectiveBalanceRatio
      const adjustedTaxable = entry.rent - entry.expenses - adjustedInterest - entry.deprec
      const interestSaved = entry.interest - adjustedInterest

      const operatingShare = ownerTaxable !== 0
        ? adjustedTaxable / ownerTaxable
        : 1 / Math.max(1, ownerEntries.length)
      const allocatedPropertyTax = ownerProfile.operatingTaxEffect * operatingShare

      const saleSummary = saleYear === year ? saleSummaries[projected.property.id] : null
      const saleShare = saleSummary && ownerSaleGain > 0
        ? (saleSummary.discountedGain / ownerSaleGain)
        : 0
      const allocatedSaleTax = saleSummary ? ownerProfile.saleTax * saleShare : 0

      const adjustedPretaxCashFlow = entry.rent - entry.expenses - adjustedInterest - entry.principal
      const afterTaxCashFlow = adjustedPretaxCashFlow + allocatedPropertyTax
      propertyCashflowTotal += afterTaxCashFlow
      propertyTaxEffectTotal += allocatedPropertyTax
      saleTaxTotal += allocatedSaleTax
      offsetInterestSavedTotal += interestSaved

      propertyCashflowById[projected.property.id] = (propertyCashflowById[projected.property.id] ?? 0) + afterTaxCashFlow
      propertyTaxBenefits[projected.property.id] = (propertyTaxBenefits[projected.property.id] ?? 0) + allocatedPropertyTax
      propertyFinalYear[projected.property.id] = year
      offsetInterestSavedByProperty[projected.property.id] = (offsetInterestSavedByProperty[projected.property.id] ?? 0) + interestSaved

      if (projected.property.mode === 'buying' && projected.startYear === year) {
        const funding = redrawFundingByProperty[projected.property.id]
        const capitalCall = funding ? funding.nonDepositCosts : projected.upfront.totalCashIn
        capitalCallsTotal += capitalCall
        capitalCallsById[projected.property.id] = (capitalCallsById[projected.property.id] ?? 0) + capitalCall
      }

      if (saleSummary) {
        const grossProceeds = saleSummary.saleValue - saleSummary.sellingCosts - entry.loanBalance
        const netSaleProceeds = grossProceeds - allocatedSaleTax
        saleProceedsTotal += netSaleProceeds
        saleTaxByProperty[projected.property.id] = (saleTaxByProperty[projected.property.id] ?? 0) + allocatedSaleTax

        propertyDetails.push({
          propertyId: projected.property.id,
          name: projected.property.name,
          ownerId,
          ownerName: ownerProfile.name,
          mode: projected.property.mode,
          localYear: entry.localYear,
          rent: entry.rent,
          expenses: entry.expenses,
          landTax: entry.landTax,
          landTaxPosition: entry.landTaxPosition,
          interest: entry.interest,
          redrawInterest: entry.redrawInterest,
          adjustedInterest,
          principal: entry.principal,
          redrawPrincipal: entry.redrawPrincipal,
          depreciation: entry.deprec,
          propertyTaxable: adjustedTaxable,
          allocatedPropertyTax,
          offsetApplied,
          offsetInterestSaved: interestSaved,
          adjustedPretaxCashFlow,
          afterTaxCashFlow,
          saleTriggered: true,
          saleSummary: {
            ...saleSummary,
            loanPayout: entry.loanBalance,
            grossProceeds,
            allocatedSaleTax,
            netSaleProceeds
          },
          funding: redrawFundingByProperty[projected.property.id] ?? null
        })
        return
      }

      propertyDetails.push({
        propertyId: projected.property.id,
        name: projected.property.name,
        ownerId,
        ownerName: ownerProfile.name,
        mode: projected.property.mode,
        localYear: entry.localYear,
        rent: entry.rent,
        expenses: entry.expenses,
        landTax: entry.landTax,
        landTaxPosition: entry.landTaxPosition,
        interest: entry.interest,
        redrawInterest: entry.redrawInterest,
        adjustedInterest,
        principal: entry.principal,
        redrawPrincipal: entry.redrawPrincipal,
        depreciation: entry.deprec,
        propertyTaxable: adjustedTaxable,
        allocatedPropertyTax,
        offsetApplied,
        offsetInterestSaved: interestSaved,
        adjustedPretaxCashFlow,
        afterTaxCashFlow,
        saleTriggered: false,
        saleSummary: null,
        funding: redrawFundingByProperty[projected.property.id] ?? null
      })
    })

    let etfDistributionTax = 0
    if (etfBalance > 0 && etfOwner) {
      const distribution = etfBalance * householdGoal.etfDistYield / 100
      const ownerProfile = peopleMap[etfOwner.id]
      const taxWithoutDist = totalTax(ownerProfile.salary + ownerProfile.operatingTaxable + ownerProfile.saleGain)
      const taxWithDist = totalTax(ownerProfile.salary + ownerProfile.operatingTaxable + ownerProfile.saleGain + distribution)
      const distTax = taxWithDist - taxWithoutDist
      etfDistributionTax = distTax
      const afterTaxDist = distribution - distTax
      etfBalance += afterTaxDist
      etfCostBase += afterTaxDist
      etfBalance *= 1 + householdGoal.etfCapitalGrowth / 100
    }

    const householdAfterTaxIncome = sum(personProfiles.map(profile => profile.afterTaxSalary))
    const netBeforeStrategy = householdAfterTaxIncome + propertyCashflowTotal + saleProceedsTotal - capitalCallsTotal - livingExpenses

    if (netBeforeStrategy >= 0) {
      if (routesSurplusToEtf(strategyCase.strategyType, year, lastBuyYear)) {
        etfBalance += netBeforeStrategy
        etfCostBase += netBeforeStrategy
      } else {
        liquidCash += netBeforeStrategy
      }
    } else {
      liquidCash += netBeforeStrategy
    }

    if (isBuyIpEtfStrategy(strategyCase.strategyType) && year === lastBuyYear && liquidCash > 0) {
      etfBalance += liquidCash
      etfCostBase += liquidCash
      liquidCash = 0
    }

    annualRows.push({
      year,
      householdAfterTaxIncome,
      livingExpenses,
      propertyCashflow: propertyCashflowTotal,
      propertyTaxEffect: propertyTaxEffectTotal,
      saleProceeds: saleProceedsTotal,
      saleTax: saleTaxTotal,
      offsetInterestSaved: offsetInterestSavedTotal,
      capitalCalls: capitalCallsTotal,
      redrawCapacity: redrawCapacityTotal,
      redrawUsed: redrawUsedTotal,
      redrawShortfall: redrawShortfallTotal,
      purchaseCosts: purchaseCostCapitalCalls,
      liquidCapitalShortfall: liquidCapitalShortfallTotal,
      netBeforeStrategy,
      liquidCash,
      etfBalance,
      etfCostBase,
      taxPaid: sum(personProfiles.map(profile => totalTax(profile.salary + profile.operatingTaxable + profile.saleGain))) + etfDistributionTax,
      people: personProfiles.map(clonePersonProfile),
      offsetAllocations: { ...offsetAllocations },
      properties: propertyDetails
    })
  })

  const targetYear = strategyCase.targetYear
  const purchaseRow = annualRows.find(row => row.year === targetYear)
  const buyFundingByTarget = Object.values(redrawFundingByProperty)
    .filter(funding => funding.purchaseYear <= targetYear)
  const requiredRedrawForDeposits = sum(buyFundingByTarget.map(funding => funding.requiredRedraw))
  const availableRedrawCapacityAtPurchases = sum(buyFundingByTarget.map(funding => funding.availableRedrawCapacity))
  const redrawUsedForDeposits = sum(buyFundingByTarget.map(funding => funding.redrawUsed))
  const redrawShortfallAtPurchases = sum(buyFundingByTarget.map(funding => funding.redrawShortfall))
  const purchaseCostsToTarget = sum(buyFundingByTarget.map(funding => funding.nonDepositCosts))
  const liquidCapitalShortfallAtPurchases = sum(buyFundingByTarget.map(funding => funding.liquidCapitalShortfall))
  const buyStrategyFeasible = redrawShortfallAtPurchases <= 0 && liquidCapitalShortfallAtPurchases <= 0
  const purchaseHorizonYears = targetYear - currentYear
  const targetPporPrice = projectAssetValue(householdGoal.pporPriceToday, householdGoal.sydneyGrowth, purchaseHorizonYears)
  const requiredDeposit = targetPporPrice * householdGoal.depositPct / 100
  const requiredUpfront = requiredDeposit + householdGoal.pporBuyingCosts + householdGoal.cashBuffer

  const owner = peopleById[etfOwner?.id]
  const relativeYear = targetYear - currentYear + 1
  const ownerSalary = owner
    ? projectPersonSalary(owner, relativeYear, { saleYear: null, saleMode: 'normal' })
    : 0
  const targetEtfNet = Math.max(0, requiredUpfront - (purchaseRow?.liquidCash ?? 0))
  const etfSalePlan = routesSurplusToEtf(strategyCase.strategyType, targetYear, lastBuyYear) && purchaseRow
    ? findEtfSaleForTargetNet({
        targetNet: targetEtfNet,
        etfBalance: purchaseRow.etfBalance,
        etfCostBase: purchaseRow.etfCostBase,
        ownerTaxableIncome: ownerSalary,
        purchaseHorizonYears,
        cgtDiscount: householdGoal.cgtDiscount
      })
    : {
        targetNet: targetEtfNet,
        grossSaleAmount: 0,
        soldCostBase: 0,
        realizedGain: 0,
        discountedGain: 0,
        tax: 0,
        net: 0,
        remainingBalance: purchaseRow?.etfBalance ?? 0,
        remainingCostBase: purchaseRow?.etfCostBase ?? 0,
        maxNet: 0
      }

  let etfLiquidationNet = 0
  let etfLiquidationTax = 0
  let etfLiquidationGross = 0
  let etfBalanceRemainingAtPurchase = purchaseRow?.etfBalance ?? 0
  let etfCostBaseRemainingAtPurchase = purchaseRow?.etfCostBase ?? 0
  let etfMaxNetAvailableAtPurchase = purchaseRow?.liquidCash ?? 0
  if (routesSurplusToEtf(strategyCase.strategyType, targetYear, lastBuyYear) && purchaseRow) {
    etfLiquidationGross = etfSalePlan.grossSaleAmount
    etfLiquidationTax = etfSalePlan.tax
    etfLiquidationNet = etfSalePlan.net
    etfBalanceRemainingAtPurchase = etfSalePlan.remainingBalance
    etfCostBaseRemainingAtPurchase = etfSalePlan.remainingCostBase
    etfMaxNetAvailableAtPurchase = (purchaseRow?.liquidCash ?? 0) + etfSalePlan.maxNet
  }

  const liquidFundsAtPurchase = (purchaseRow?.liquidCash ?? 0) + etfLiquidationNet
  const equityContribution = Math.max(0, liquidFundsAtPurchase - householdGoal.pporBuyingCosts - householdGoal.cashBuffer)
  const pporLoanRequired = Math.max(0, targetPporPrice - equityContribution)
  const canBuyOnTime = liquidFundsAtPurchase >= requiredUpfront
  const annualPporPayment = annualLoanPayment(pporLoanRequired, householdGoal.pporInterestRate, householdGoal.pporLoanTerm)
  const annualPporPaymentStress = annualLoanPayment(pporLoanRequired, householdGoal.pporInterestRate + 1, householdGoal.pporLoanTerm)

  const purchasePlusOneRow = annualRows.find(row => row.year === targetYear + 1)
  const year1SurplusAfterPpor = (purchasePlusOneRow?.netBeforeStrategy ?? 0) - annualPporPayment
  const year1SurplusAfterPporStress = (purchasePlusOneRow?.netBeforeStrategy ?? 0) - annualPporPaymentStress

  const retainedEquityAtPurchase = includedProperties.reduce((total, projected) => {
    const saleYear = saleYears[projected.property.id]
    if (saleYear && saleYear <= targetYear) return total
    return total + (buildCaseEntry(projected, targetYear)?.equity ?? 0)
  }, 0)
  const remainingDebtAtPurchase = includedProperties.reduce((total, projected) => {
    const saleYear = saleYears[projected.property.id]
    if (saleYear && saleYear <= targetYear) return total
    return total + (buildCaseEntry(projected, targetYear)?.loanBalance ?? 0)
  }, 0)
  const leftoverCash = Math.max(0, liquidFundsAtPurchase - requiredUpfront)
  const netWorthAtPurchase = retainedEquityAtPurchase + equityContribution + householdGoal.cashBuffer + leftoverCash + etfBalanceRemainingAtPurchase

  const pporValue5y = projectAssetValue(targetPporPrice, householdGoal.sydneyGrowth, 5)
  const pporLoanBalance5y = amortiseLoan({
    principal: pporLoanRequired,
    annualRate: householdGoal.pporInterestRate / 100,
    termYears: householdGoal.pporLoanTerm,
    type: 'PI',
    ioYears: 0,
    projectionYears: 5
  })[4]?.balance ?? pporLoanRequired

  let postPurchaseCash = householdGoal.cashBuffer + leftoverCash
  annualRows
    .filter(row => row.year > targetYear)
    .forEach(row => {
      postPurchaseCash += row.netBeforeStrategy - annualPporPayment
    })

  const etfBalance5yPostPurchase = routesSurplusToEtf(strategyCase.strategyType, targetYear, lastBuyYear)
    ? projectRetainedEtfBalance({
        startingBalance: etfBalanceRemainingAtPurchase,
        startingCostBase: etfCostBaseRemainingAtPurchase,
        annualRows,
        startYear: targetYear,
        endYear: targetYear + 5,
        ownerId: etfOwner?.id,
        householdGoal
      })
    : 0

  const retainedEquity5y = includedProperties.reduce((total, projected) => {
    const saleYear = saleYears[projected.property.id]
    if (saleYear && saleYear <= targetYear + 5) return total
    return total + (
      buildCaseEntry(projected, targetYear + 5)?.equity
      ?? buildCaseEntry(projected, targetYear)?.equity
      ?? 0
    )
  }, 0)
  const netWorth5yPostPurchase = retainedEquity5y + Math.max(0, pporValue5y - pporLoanBalance5y) + postPurchaseCash + etfBalance5yPostPurchase

  const stressPporLoanIfPriceUp = Math.max(
    0,
    targetPporPrice * 1.1 - Math.max(0, etfMaxNetAvailableAtPurchase - householdGoal.pporBuyingCosts - householdGoal.cashBuffer)
  )

  const totalTaxToPurchaseDate = sum(
    annualRows
      .filter(row => row.year <= targetYear)
      .map(row => row.taxPaid)
  ) + etfLiquidationTax
  const totalCgtToPurchaseDate = sum(
    annualRows
      .filter(row => row.year <= targetYear)
      .map(row => row.saleTax)
  ) + etfLiquidationTax

  const propertySnapshots = buildPropertyActions(includedProperties, saleYears, peopleById).map(action => {
    const projected = includedProperties.find(item => item.property.id === action.propertyId)
    const purchaseEntry = projected ? buildCaseEntry(projected, targetYear) : null
    const funding = redrawFundingByProperty[action.propertyId] ?? null
    return {
      ...action,
      valueAtPurchase: purchaseEntry?.propertyValue ?? 0,
      equityAtPurchase: purchaseEntry?.equity ?? 0,
      remainingDebtAtPurchase: purchaseEntry?.loanBalance ?? 0,
      landTaxAtPurchase: purchaseEntry?.landTax ?? 0,
      landTaxPositionAtPurchase: purchaseEntry?.landTaxPosition ?? null,
      cumulativeCashflow: propertyCashflowById[action.propertyId] ?? 0,
      cumulativeTaxBenefit: propertyTaxBenefits[action.propertyId] ?? 0,
      offsetInterestSaved: offsetInterestSavedByProperty[action.propertyId] ?? 0,
      saleTax: saleTaxByProperty[action.propertyId] ?? 0,
      activeThrough: propertyFinalYear[action.propertyId] ?? targetYear,
      fundingSourcePropertyId: funding?.sourcePropertyId ?? null,
      fundingSourcePropertyName: funding?.sourcePropertyName ?? '',
      requiredRedraw: funding?.requiredRedraw ?? 0,
      availableRedrawCapacity: funding?.availableRedrawCapacity ?? 0,
      redrawUsed: funding?.redrawUsed ?? 0,
      redrawShortfall: funding?.redrawShortfall ?? 0,
      nonDepositCosts: funding?.nonDepositCosts ?? 0,
      liquidCapitalShortfall: funding?.liquidCapitalShortfall ?? 0
    }
  })

  const cashFlowsForIrr = [
    0,
    ...annualRows
      .filter(row => row.year <= targetYear)
      .map(row => row.netBeforeStrategy)
  ]

  return {
    caseId: strategyCase.id,
    caseName: strategyCase.name,
    shortLabel: strategyCase.shortLabel,
    strategyType: strategyCase.strategyType,
    targetYear,
    note: strategyCase.note,
    exportMeta: {
      analysisEndYear,
      includedPropertyIds: includedProperties.map(projected => projected.property.id),
      saleYears
    },
    annualRows,
    propertySnapshots,
    offsetTrackedPropertyCount,
    startingLiquidCapital,
    requiredRedrawForDeposits,
    availableRedrawCapacityAtPurchases,
    redrawUsedForDeposits,
    redrawShortfallAtPurchases,
    purchaseCostsToTarget,
    liquidCapitalShortfallAtPurchases,
    buyStrategyFeasible,
    remainingDebtAtPurchase,
    liquidFundsAtPurchase,
    requiredDeposit,
    requiredUpfront,
    targetPporPrice,
    pporLoanRequired,
    annualPporPayment,
    annualPporPaymentStress,
    canBuyOnTime,
    totalTaxToPurchaseDate,
    totalCgtToPurchaseDate,
    etfLiquidationGross,
    etfLiquidationNet,
    etfLiquidationTax,
    etfBalanceRemainingAtPurchase,
    etfBalance5yPostPurchase,
    year1SurplusAfterPpor,
    year1SurplusAfterPporStress,
    netWorthAtPurchase,
    netWorth5yPostPurchase,
    stressPporLoanIfPriceUp,
    bufferRemaining: liquidFundsAtPurchase - requiredUpfront,
    irrLikeReturn: calcIRR(cashFlowsForIrr),
    purchaseReadiness: {
      liquidFundsAtPurchase,
      requiredDeposit,
      requiredUpfront,
      targetPporPrice,
      pporLoanRequired,
      annualPporPayment,
      canBuyOnTime,
      bufferRemaining: liquidFundsAtPurchase - requiredUpfront
    }
  }
}

export function calculateStrategyCases(state) {
  const { householdGoal, people, properties, strategyCases } = state
  const analysisEndYear = householdGoal.targetYearLong + 5
  const projectedProperties = properties.map(property =>
    buildProjectedProperty(property, householdGoal.currentYear, analysisEndYear)
  )
  const caseResults = strategyCases.map(strategyCase =>
    evaluateCase(strategyCase, householdGoal, people, projectedProperties)
  )
  const activeCase = caseResults.find(result => result.caseId === state.activeCaseId) ?? caseResults[0] ?? null

  return {
    caseResults,
    activeCase
  }
}
