import { describe, expect, it } from 'vitest'
import { calculatePortfolio } from '../calculate.js'

describe('calculatePortfolio', () => {
  it('uses the property mode when inputs do not include mode', () => {
    const properties = [
      {
        id: 'own-1',
        name: 'Existing property',
        mode: 'owning',
        inputs: {
          purchasePrice: 700000,
          state: 'WA',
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
      }
    ]

    const globalInputs = {
      salary: 150000,
      cgtDiscount: 0.5,
      etfDistYield: 2,
      etfCapitalGrowth: 6,
      etfDrawdownPct: 3.5
    }

    const { propertyResults, portfolio } = calculatePortfolio(properties, globalInputs)

    expect(propertyResults).toHaveLength(1)
    expect(propertyResults[0].sale.netSaleProceeds).toSatisfy(Number.isFinite)
    expect(propertyResults[0].returns.cumulativeCashFlow).toSatisfy(Number.isFinite)
    expect(portfolio.totalEquityFinal).toSatisfy(Number.isFinite)
  })

  it('projects household affordability from salary growth and living expenses', () => {
    const properties = [
      {
        id: 'buy-1',
        name: 'Test property',
        mode: 'buying',
        inputs: {
          purchasePrice: 800000,
          depositPct: 20,
          stampDuty: 30000,
          legals: 2000,
          inspections: 800,
          buyersAgentFees: 0,
          loanTerm: 30,
          state: 'NSW',
          propertyType: 'established',
          landValue: 450000,
          yearBuilt: 2015,
          interestRate: 6.2,
          loanType: 'PI',
          ioYears: 5,
          weeklyRent: 650,
          vacancyWeeks: 2,
          council: 1800,
          strata: 0,
          insurance: 1500,
          maintenance: 2000,
          pmPct: 7,
          expenseInflation: 3,
          div43Value: 250000,
          div40Value: 0,
          div40Rate: 18,
          sellingCostsPct: 2.5,
          capitalGrowth: 5,
          rentGrowth: 3,
          years: 3
        }
      }
    ]

    const globalInputs = {
      salary: 120000,
      salaryGrowth: 5,
      livingExpenses: 50000,
      livingExpenseInflation: 4,
      cgtDiscount: 0.5,
      etfDistYield: 2,
      etfCapitalGrowth: 6,
      etfDrawdownPct: 3.5
    }

    const { propertyResults, portfolio } = calculatePortfolio(properties, globalInputs)
    const household = propertyResults[0].household

    expect(household.yearData).toHaveLength(3)
    expect(household.yearData[1].salary).toBeGreaterThan(household.yearData[0].salary)
    expect(household.yearData[1].livingExpenses).toBeGreaterThan(household.yearData[0].livingExpenses)
    expect(household.year1TakeHomeShare).toBeGreaterThanOrEqual(0)
    expect(portfolio.profileSummary.afterTaxIncome).toBeGreaterThan(0)
    expect(portfolio.profileSummary.surplusAfterPortfolio).toSatisfy(Number.isFinite)
  })

  it('applies a per-property 33% CGT discount override when selling', () => {
    const properties = [
      {
        id: 'own-1',
        name: 'Existing property',
        mode: 'owning',
        inputs: {
          purchasePrice: 700000,
          state: 'WA',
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
      }
    ]

    const globalInputs = {
      salary: 150000,
      cgtDiscount: 0.5,
      etfDistYield: 2,
      etfCapitalGrowth: 6,
      etfDrawdownPct: 3.5
    }

    const defaultResult = calculatePortfolio(properties, globalInputs)
    const overrideResult = calculatePortfolio([
      {
        ...properties[0],
        inputs: {
          ...properties[0].inputs,
          cgtDiscountOverride: '0.33'
        }
      }
    ], globalInputs)

    expect(overrideResult.propertyResults[0].sale.cgt).toBeGreaterThan(defaultResult.propertyResults[0].sale.cgt)
  })
})
