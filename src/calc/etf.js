import { totalTax } from './tax.js'
import { calcIRR } from './irr.js'
import { projectSalary } from './profile.js'

// ============ ETF SIMULATION ============
// Like-for-like: ETF receives totalCashIn at year 0, plus every year's "top-up"
// (the out-of-pocket that the property demanded in that year). Positive property
// cash flows are NOT contributed — in the ETF world, that income doesn't exist.
// Distributions are taxed annually at marginal rate and reinvested after tax
// (reinvestment adds to cost base).
//
// Exit strategy: drawdown instead of mass sell-off.
// Each year of drawdown: distributions cover income first; small parcels are sold
// to make up the gap to the target withdrawal rate. This spreads CGT over many
// years and lets 96%+ of the portfolio keep compounding.
export function simulateETF(inp, propertyCashFlows, totalCashIn) {
  const distYield  = inp.etfDistYield / 100
  const capGrowth  = inp.etfCapitalGrowth / 100
  const drawdownPct = (inp.etfDrawdownPct ?? 3.5) / 100

  let balance = totalCashIn
  let costBase = totalCashIn
  let totalContributed = totalCashIn
  const balanceHistory = [balance]
  const cashFlowStream = [-totalCashIn]

  for (let y = 1; y <= inp.years; y++) {
    const topUp = Math.max(0, -propertyCashFlows[y - 1])
    balance += topUp
    costBase += topUp
    totalContributed += topUp
    cashFlowStream.push(-topUp)

    // Distributions on start-of-year (post-contribution) balance — taxed, reinvested
    const distribution = balance * distYield
    const salary = projectSalary(inp, y)
    const taxOnDist = Math.max(0, totalTax(salary + distribution) - totalTax(salary))
    const afterTaxDist = distribution - taxOnDist
    balance += afterTaxDist
    costBase += afterTaxDist

    // Capital growth
    balance *= (1 + capGrowth)

    balanceHistory.push(balance)
  }

  // ---- Drawdown exit (replaces mass sell-off) ----
  // Target annual withdrawal = drawdownPct × portfolio value
  // Step 1: natural distribution income (already computed above for accumulation;
  //         re-derive here for the first drawdown year using end-of-accumulation balance).
  // Step 2: sell small parcels to cover the shortfall — CGT with 50% discount.

  const targetWithdrawal = balance * drawdownPct

  // Distribution component
  const ddDistribution  = balance * distYield
  const drawdownSalary  = projectSalary(inp, inp.years + 1)
  const ddTaxOnDist     = Math.max(0, totalTax(drawdownSalary + ddDistribution) - totalTax(drawdownSalary))
  const ddAfterTaxDist  = ddDistribution - ddTaxOnDist

  // Parcel sale component
  const shortfall = Math.max(0, targetWithdrawal - ddAfterTaxDist)
  // Gain fraction: what proportion of any parcel sale is capital gain
  const gainFraction = balance > 0 ? Math.max(0, (balance - costBase) / balance) : 0
  // Approximate marginal rate to solve gross parcel needed to net shortfall after CGT
  const marginalRate = (totalTax(drawdownSalary + 10_000) - totalTax(drawdownSalary)) / 10_000
  // Solve: grossParcel × (1 − gainFraction × 0.5 × marginalRate) ≈ shortfall
  const grossParcel = shortfall > 0
    ? shortfall / Math.max(0.01, 1 - gainFraction * 0.5 * marginalRate)
    : 0
  const parcelGain           = grossParcel * gainFraction
  const discountedParcelGain = inp.years > 1 ? parcelGain * 0.5 : Math.max(0, parcelGain)
  const parcelCGT            = Math.max(0, totalTax(drawdownSalary + discountedParcelGain) - totalTax(drawdownSalary))
  const netFromParcel        = grossParcel - parcelCGT

  const annualIncome     = ddAfterTaxDist + netFromParcel
  const annualCGT        = parcelCGT
  // Portfolio after first drawdown year (distributions paid out, parcel sold, rest grows)
  const portfolioAfterDD = (balance - ddDistribution - grossParcel) * (1 + capGrowth)

  // For IRR: treat portfolio balance (no mass CGT) as terminal value —
  // the drawdown will realise gains gradually with minimal annual CGT.
  cashFlowStream[cashFlowStream.length - 1] += balance
  const irr = calcIRR(cashFlowStream)

  const profit = balance - totalContributed

  return {
    balanceHistory,
    portfolioBalance: balance,
    costBase,
    totalContributed,
    profit,
    irr,

    // Drawdown metrics
    drawdownPct,
    targetWithdrawal,
    annualIncome,
    annualCGT,
    incomeFromDistributions: ddAfterTaxDist,
    incomeFromParcels: netFromParcel,
    grossParcelSold: grossParcel,
    portfolioAfterDD,

    // Legacy fields kept so render.js chart logic doesn't break
    salePrice: balance,
    capitalGain: balance - costBase,
    cgt: 0,
    netProceeds: balance,
  }
}
