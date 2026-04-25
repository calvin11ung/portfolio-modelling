import { totalTax } from './tax.js'
import { calcLandTax } from './landTax.js'
import { estimateLMI } from './lmi.js'
import { amortiseLoan } from './loan.js'
import { calcIRR } from './irr.js'
import { resolvePropertyCgtDiscount } from './cgt.js'
import { simulateETF } from './etf.js'
import { projectProfileYear, projectSalary } from './profile.js'

// ---- Raw year-by-year data (no tax attribution yet) ----
function computeRaw(inp) {
  let stampDuty, deposit, loanAmount, lmi, upfrontCosts, totalCashIn, projectionStart

  if (inp.mode === 'owning') {
    stampDuty = deposit = lmi = upfrontCosts = 0
    loanAmount = inp.currentLoanBalance
    // For already-owned properties we model the decision from today:
    // keep the property vs redeploy today's equity into the ETF benchmark.
    totalCashIn = Math.max(1, inp.currentValue - inp.currentLoanBalance)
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

  const loanTerm = inp.mode === 'owning' ? inp.remainingLoanTerm : inp.loanTerm
  const loanYears = amortiseLoan({
    principal: loanAmount,
    annualRate: inp.interestRate / 100,
    termYears: loanTerm,
    type: inp.loanType,
    ioYears: inp.ioYears,
    projectionYears: inp.years
  })

  const CURRENT_YEAR = new Date().getFullYear()
  const buildingAge = Math.max(0, CURRENT_YEAR - inp.yearBuilt)
  const div43RemainingYears = inp.yearBuilt >= 1987 ? Math.max(0, 40 - buildingAge) : 0

  let cumulativeDiv43 = 0
  let div40Remaining = inp.propertyType === 'new' ? inp.div40Value : 0
  const yearData = []

  for (let y = 1; y <= inp.years; y++) {
    const rentAnnual    = inp.weeklyRent * (52 - inp.vacancyWeeks) * Math.pow(1 + inp.rentGrowth/100, y - 1)
    const propertyValue = projectionStart * Math.pow(1 + inp.capitalGrowth/100, y)
    const currentLandVal = inp.landValue * Math.pow(1 + inp.capitalGrowth/100, y - 1)

    const expenseFactor = Math.pow(1 + inp.expenseInflation/100, y - 1)
    const pm = rentAnnual * inp.pmPct / 100
    const otherExpenses = (inp.council + inp.strata + inp.insurance + inp.maintenance) * expenseFactor
    const landTax = calcLandTax(inp.state, currentLandVal)
    const totalExpenses = pm + otherExpenses + landTax

    const loanEntry = loanYears[y - 1] ?? {interest: 0, principal: 0, balance: 0}
    const interest   = loanEntry.interest
    const principal  = loanEntry.principal
    const loanBalance = loanEntry.balance

    const div43Annual = (y <= div43RemainingYears) ? inp.div43Value * 0.025 : 0
    const div40Annual = div40Remaining * inp.div40Rate / 100
    div40Remaining -= div40Annual
    cumulativeDiv43 += div43Annual

    const propertyTaxable = rentAnnual - totalExpenses - interest - div43Annual - div40Annual

    yearData.push({
      year: y, propertyValue, rent: rentAnnual, expenses: totalExpenses,
      interest, principal, landTax,
      div43: div43Annual, div40: div40Annual, deprec: div43Annual + div40Annual,
      propertyTaxable,
      taxBenefit: 0,   // filled in by caller
      cashFlow: 0,     // filled in by caller
      cumulativeCashFlow: 0,
      loanBalance, equity: propertyValue - loanBalance
    })
  }

  return {
    yearData, cumulativeDiv43,
    upfront: {
      stampDuty, deposit, lmi,
      legals: inp.mode === 'owning' ? 0 : (inp.legals ?? 0),
      inspections: inp.mode === 'owning' ? 0 : (inp.inspections ?? 0),
      buyersAgentFees: inp.mode === 'owning' ? 0 : (inp.buyersAgentFees ?? 0),
      upfrontCosts, totalCashIn, loanAmount,
      isOwning: inp.mode === 'owning',
      initialEquity: totalCashIn
    },
    projectionStart
  }
}

// ---- Finalise a single property after tax benefit has been filled in ----
function finalise(raw, inp, globalInputs) {
  const { yearData, cumulativeDiv43, upfront, projectionStart } = raw

  let cumulativeCashFlow = 0
  yearData.forEach(yd => {
    cumulativeCashFlow += yd.cashFlow
    yd.cumulativeCashFlow = cumulativeCashFlow
  })

  const last = yearData[yearData.length - 1]
  const saleValue    = last.propertyValue
  const sellingCosts = saleValue * inp.sellingCostsPct / 100
  const loanPayout   = last.loanBalance
  const grossProceeds = saleValue - sellingCosts - loanPayout

  const cgtDiscount = resolvePropertyCgtDiscount(inp.cgtDiscountOverride, globalInputs.cgtDiscount)
  const costBase    = inp.mode === 'owning'
    ? inp.purchasePrice - cumulativeDiv43
    : inp.purchasePrice + upfront.upfrontCosts - cumulativeDiv43
  const capitalGain = saleValue - sellingCosts - costBase
  const eligible    = inp.mode === 'owning' || inp.years > 1
  const discountedGain = eligible && capitalGain > 0
    ? capitalGain * (1 - cgtDiscount)
    : Math.max(0, capitalGain)
  const saleYearSalary = projectSalary(globalInputs, inp.years)
  const taxWithoutGain = totalTax(saleYearSalary)
  const taxWithGain    = totalTax(saleYearSalary + discountedGain)
  const cgt = Math.max(0, taxWithGain - taxWithoutGain)

  const netSaleProceeds = grossProceeds - cgt

  const cfForIRR = [-upfront.totalCashIn]
  yearData.forEach((d, i) => {
    cfForIRR.push(d.cashFlow + (i === inp.years - 1 ? netSaleProceeds : 0))
  })
  const irr = calcIRR(cfForIRR)
  const totalProfit = cfForIRR.reduce((a, b) => a + b, 0)
  const roe = upfront.totalCashIn > 0 ? totalProfit / upfront.totalCashIn : 0

  const inpForETF = { ...inp, ...globalInputs }
  const propertyCashFlows = yearData.map(d => d.cashFlow)
  const etf = simulateETF(inpForETF, propertyCashFlows, upfront.totalCashIn)
  const household = buildHouseholdImpact(globalInputs, propertyCashFlows)

  return {
    upfront,
    yearData,
    sale: {saleValue, sellingCosts, loanPayout, grossProceeds, costBase, capitalGain,
           discountedGain, cgt, netSaleProceeds, cumulativeDiv43},
    returns: {irr, totalProfit, cumulativeCashFlow, roe},
    etf,
    household
  }
}

function buildHouseholdImpact(globalInputs, propertyCashFlows) {
  const yearData = propertyCashFlows.map((propertyCashFlow, index) => {
    const profileYear = projectProfileYear(globalInputs, index + 1)
    return {
      ...profileYear,
      propertyCashFlow,
      topUpRequired: Math.max(0, -propertyCashFlow),
      surplusAfterProperty: profileYear.surplusBeforeProperties + propertyCashFlow
    }
  })

  const year1 = yearData[0] ?? projectProfileYear(globalInputs, 1)
  const worstYearEntry = yearData.reduce((worst, current) => {
    if (!worst || current.surplusAfterProperty < worst.surplusAfterProperty) return current
    return worst
  }, null)

  return {
    yearData,
    year1TopUp: year1.topUpRequired ?? 0,
    year1TakeHomeShare: year1.afterTaxIncome > 0 ? (year1.topUpRequired ?? 0) / year1.afterTaxIncome : 0,
    worstSurplus: worstYearEntry?.surplusAfterProperty ?? year1.surplusBeforeProperties,
    worstYear: worstYearEntry?.year ?? 1,
    firstSelfFundingYear: yearData.find(d => d.propertyCashFlow >= 0)?.year ?? null
  }
}

// ---- Portfolio calculation with stacked taxes ----
export function calculatePortfolio(properties, globalInputs) {
  if (properties.length === 0) return { propertyResults: [], portfolio: null }

  const calcInputs = properties.map(property => ({ ...property.inputs, mode: property.mode }))
  const raws = calcInputs.map(inputs => computeRaw(inputs))

  // Fill tax benefit for each property-year using stacked approach
  const maxYears = Math.max(...properties.map(p => p.inputs.years))

  for (let yi = 0; yi < maxYears; yi++) {
    const year = yi + 1
    // Sum taxable income across all properties for this year (only those still in projection)
    const combinedTaxable = raws.reduce((sum, raw) => {
      return sum + (raw.yearData[yi]?.propertyTaxable ?? 0)
    }, 0)
    const salary = projectSalary(globalInputs, year)
    const baseTax = totalTax(salary)
    const stackedTax  = totalTax(salary + combinedTaxable)
    const totalBenefit = baseTax - stackedTax

    raws.forEach(raw => {
      const yd = raw.yearData[yi]
      if (!yd) return
      const share = combinedTaxable !== 0
        ? yd.propertyTaxable / combinedTaxable
        : 1 / raws.length
      yd.taxBenefit = totalBenefit * share
      yd.cashFlow   = yd.rent - yd.expenses - yd.interest - yd.principal + yd.taxBenefit
    })
  }

  // Finalise each property
  const propertyResults = raws.map((raw, i) => finalise(raw, calcInputs[i], globalInputs))

  // Portfolio aggregates
  const portfolio = aggregatePortfolio(propertyResults, properties, globalInputs, raws)

  return { propertyResults, portfolio }
}

function aggregatePortfolio(results, properties, globalInputs, raws) {
  const maxYears = Math.max(...properties.map(p => p.inputs.years))

  const totalEquityFinal   = results.reduce((s, r) => s + r.sale.netSaleProceeds, 0)
  const totalCumulativeCF  = results.reduce((s, r) => s + r.returns.cumulativeCashFlow, 0)
  const totalProfit        = results.reduce((s, r) => s + r.returns.totalProfit, 0)
  const validIRRs          = results.map(r => r.returns.irr).filter(v => isFinite(v))
  const meanIRR            = validIRRs.length > 0 ? validIRRs.reduce((a, b) => a + b, 0) / validIRRs.length : NaN

  // Combined year-by-year (sum active properties each year)
  const yearData = []
  for (let yi = 0; yi < maxYears; yi++) {
    const year = yi + 1
    let totalEquity = 0, totalCF = 0, totalRent = 0, totalExpenses = 0
    results.forEach((r, i) => {
      const yd = r.yearData[yi]
      if (!yd) {
        // Property sold — add final net sale proceeds as equity in remaining years
        totalEquity += r.sale.netSaleProceeds
      } else {
        totalEquity += yd.equity
        totalCF     += yd.cashFlow
        totalRent   += yd.rent
        totalExpenses += yd.expenses
      }
    })
    const profileYear = projectProfileYear(globalInputs, year)
    yearData.push({
      year,
      totalEquity,
      totalCF,
      totalRent,
      totalExpenses,
      ...profileYear,
      surplusAfterPortfolio: profileYear.surplusBeforeProperties + totalCF
    })
  }

  // Combined ETF comparison: sum all initial cash + use combined cashflows
  const combinedCashIn = results.reduce((s, r) => s + r.upfront.totalCashIn, 0)
  const combinedCFs    = yearData.map(yd => yd.totalCF)
  const etfInp = {
    ...globalInputs,
    years: maxYears,
    salary: globalInputs.salary,
    etfDistYield: globalInputs.etfDistYield,
    etfCapitalGrowth: globalInputs.etfCapitalGrowth,
    etfDrawdownPct: globalInputs.etfDrawdownPct
  }
  const etf = simulateETF(etfInp, combinedCFs, combinedCashIn)

  const year1 = yearData[0] ?? projectProfileYear(globalInputs, 1)

  return {
    totalEquityFinal,
    totalCumulativeCF,
    totalProfit,
    meanIRR,
    yearData,
    etf,
    maxYears,
    profileSummary: {
      afterTaxIncome: year1.afterTaxIncome,
      livingExpenses: year1.livingExpenses,
      surplusBeforeProperties: year1.surplusBeforeProperties,
      surplusAfterPortfolio: year1.surplusAfterPortfolio ?? year1.surplusBeforeProperties
    }
  }
}

// Legacy single-property export (kept for compatibility)
export function calculate(inp, globalInputs) {
  const raw = computeRaw(inp)
  raw.yearData.forEach(yd => {
    const salary = projectSalary(globalInputs, yd.year)
    const baseTax = totalTax(salary)
    const taxWith  = totalTax(salary + yd.propertyTaxable)
    yd.taxBenefit = baseTax - taxWith
    yd.cashFlow   = yd.rent - yd.expenses - yd.interest - yd.principal + yd.taxBenefit
  })

  return finalise(raw, inp, globalInputs)
}
