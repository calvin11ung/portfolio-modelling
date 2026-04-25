import { describe, expect, it } from 'vitest'
import { calculateStrategyCases } from '../strategies.js'

function buildStrategyCases() {
  return [
    { id: '2031-offset', targetYear: 2031, strategyType: 'offset', name: '2031 offset', shortLabel: '5y offset', note: '' },
    { id: '2031-etf', targetYear: 2031, strategyType: 'etf', name: '2031 etf', shortLabel: '5y etf', note: '' },
    { id: '2031-partner-buy-ip', targetYear: 2031, strategyType: 'partner-buy-ip', name: '2031 partner-buy-ip', shortLabel: '5y partner-buy-ip', note: '' },
    { id: '2031-partner-buy-ip-etf', targetYear: 2031, strategyType: 'partner-buy-ip-etf', name: '2031 partner-buy-ip-etf', shortLabel: '5y partner-buy-ip-etf', note: '' },
    { id: '2031-you-buy-ip', targetYear: 2031, strategyType: 'you-buy-ip', name: '2031 you-buy-ip', shortLabel: '5y you-buy-ip', note: '' },
    { id: '2031-you-buy-ip-etf', targetYear: 2031, strategyType: 'you-buy-ip-etf', name: '2031 you-buy-ip-etf', shortLabel: '5y you-buy-ip-etf', note: '' },
    { id: '2031-both-buy-ip', targetYear: 2031, strategyType: 'both-buy-ip', name: '2031 both-buy-ip', shortLabel: '5y both-buy-ip', note: '' },
    { id: '2031-both-buy-ip-etf', targetYear: 2031, strategyType: 'both-buy-ip-etf', name: '2031 both-buy-ip-etf', shortLabel: '5y both-buy-ip-etf', note: '' },
    { id: '2031-sell-ip', targetYear: 2031, strategyType: 'sell-ip', name: '2031 sell-ip', shortLabel: '5y sell-ip', note: '' },
    { id: '2036-offset', targetYear: 2036, strategyType: 'offset', name: '2036 offset', shortLabel: '10y offset', note: '' },
    { id: '2036-etf', targetYear: 2036, strategyType: 'etf', name: '2036 etf', shortLabel: '10y etf', note: '' },
    { id: '2036-partner-buy-ip', targetYear: 2036, strategyType: 'partner-buy-ip', name: '2036 partner-buy-ip', shortLabel: '10y partner-buy-ip', note: '' },
    { id: '2036-partner-buy-ip-etf', targetYear: 2036, strategyType: 'partner-buy-ip-etf', name: '2036 partner-buy-ip-etf', shortLabel: '10y partner-buy-ip-etf', note: '' },
    { id: '2036-you-buy-ip', targetYear: 2036, strategyType: 'you-buy-ip', name: '2036 you-buy-ip', shortLabel: '10y you-buy-ip', note: '' },
    { id: '2036-you-buy-ip-etf', targetYear: 2036, strategyType: 'you-buy-ip-etf', name: '2036 you-buy-ip-etf', shortLabel: '10y you-buy-ip-etf', note: '' },
    { id: '2036-both-buy-ip', targetYear: 2036, strategyType: 'both-buy-ip', name: '2036 both-buy-ip', shortLabel: '10y both-buy-ip', note: '' },
    { id: '2036-both-buy-ip-etf', targetYear: 2036, strategyType: 'both-buy-ip-etf', name: '2036 both-buy-ip-etf', shortLabel: '10y both-buy-ip-etf', note: '' },
    { id: '2036-sell-ip', targetYear: 2036, strategyType: 'sell-ip', name: '2036 sell-ip', shortLabel: '10y sell-ip', note: '' }
  ]
}

function buildState(overrides = {}) {
  return {
    householdGoal: {
      currentYear: 2026,
      targetYearShort: 2031,
      targetYearLong: 2036,
      pporPriceToday: 1800000,
      sydneyGrowth: 5,
      depositPct: 20,
      pporBuyingCosts: 90000,
      cashBuffer: 50000,
      startingLiquidCapital: 150000,
      pporInterestRate: 6,
      pporLoanTerm: 30,
      livingExpenses: 90000,
      livingExpenseInflation: 3,
      cgtDiscount: 0.5,
      etfDistYield: 2,
      etfCapitalGrowth: 6
    },
    people: [
      {
        id: 'you',
        name: 'You',
        salary: 150000,
        salaryGrowth: 3,
        sellIncomeMode: 'normal',
        reducedSalary: 100000
      },
      {
        id: 'partner',
        name: 'Partner',
        salary: 140000,
        salaryGrowth: 3,
        sellIncomeMode: 'reduced',
        reducedSalary: 60000
      }
    ],
    properties: [
      {
        id: 'existing-you-ip',
        name: 'Your IP',
        mode: 'owning',
        inputs: {
          ownerId: 'you',
          strategyScope: 'all',
          useOffsetStrategy: false,
          sellInSellStrategy: true,
          plannedSaleYear: 2031,
          purchasePrice: 720000,
          dateBought: '2020-01',
          historicStampDuty: 26000,
          historicLegals: 2500,
          capitalImprovements: 10000,
          state: 'NSW',
          propertyType: 'established',
          landValue: 420000,
          yearBuilt: 2008,
          currentValue: 980000,
          currentLoanBalance: 520000,
          remainingLoanTerm: 25,
          maxRedrawLvr: 80,
          interestRate: 6.2,
          loanType: 'PI',
          ioYears: 5,
          weeklyRent: 760,
          vacancyWeeks: 2,
          council: 1800,
          strata: 0,
          insurance: 1500,
          maintenance: 2000,
          pmPct: 7,
          expenseInflation: 3,
          div43Value: 280000,
          div40Value: 0,
          div40Rate: 18,
          sellingCostsPct: 2.5,
          capitalGrowth: 5,
          rentGrowth: 3,
          years: 10
        }
      },
      {
        id: 'existing-partner-ip',
        name: "Partner's IP",
        mode: 'owning',
        inputs: {
          ownerId: 'partner',
          strategyScope: 'all',
          useOffsetStrategy: true,
          sellInSellStrategy: true,
          plannedSaleYear: 2031,
          purchasePrice: 700000,
          dateBought: '2020-01',
          historicStampDuty: 28000,
          historicLegals: 2500,
          capitalImprovements: 15000,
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
          years: 10
        }
      },
      {
        id: 'future-partner-ip',
        name: 'Partner future IP',
        mode: 'buying',
        inputs: {
          ownerId: 'partner',
          strategyScope: 'partner-buy-ip-only',
          fundingSourcePropertyId: 'existing-partner-ip',
          useOffsetStrategy: false,
          sellInSellStrategy: false,
          plannedSaleYear: 2036,
          purchasePrice: 800000,
          purchaseYear: 2027,
          state: 'NSW',
          propertyType: 'established',
          landValue: 450000,
          yearBuilt: 2018,
          stampDuty: 30000,
          legals: 2000,
          inspections: 800,
          buyersAgentFees: 10000,
          depositPct: 20,
          interestRate: 6.2,
          loanType: 'PI',
          loanTerm: 30,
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
          years: 10
        }
      },
      {
        id: 'future-you-ip',
        name: 'Your future IP',
        mode: 'buying',
        inputs: {
          ownerId: 'you',
          strategyScope: 'you-buy-ip-only',
          fundingSourcePropertyId: 'existing-you-ip',
          useOffsetStrategy: false,
          sellInSellStrategy: false,
          plannedSaleYear: 2036,
          purchasePrice: 700000,
          purchaseYear: 2028,
          state: 'NSW',
          propertyType: 'established',
          landValue: 380000,
          yearBuilt: 2019,
          stampDuty: 27000,
          legals: 2000,
          inspections: 800,
          buyersAgentFees: 7000,
          depositPct: 20,
          interestRate: 6.2,
          loanType: 'PI',
          loanTerm: 30,
          ioYears: 5,
          weeklyRent: 620,
          vacancyWeeks: 2,
          council: 1800,
          strata: 0,
          insurance: 1500,
          maintenance: 2000,
          pmPct: 7,
          expenseInflation: 3,
          div43Value: 220000,
          div40Value: 0,
          div40Rate: 18,
          sellingCostsPct: 2.5,
          capitalGrowth: 5,
          rentGrowth: 3,
          years: 10
        }
      }
    ],
    strategyCases: buildStrategyCases(),
    activeCaseId: '2031-offset',
    ...overrides
  }
}

describe('calculateStrategyCases', () => {
  it('returns all 18 default household strategy cases', () => {
    const result = calculateStrategyCases(buildState())
    expect(result.caseResults).toHaveLength(18)
  })

  it('includes future properties only in their matching buy-IP strategy', () => {
    const result = calculateStrategyCases(buildState())
    const offset = result.caseResults.find(caseResult => caseResult.caseId === '2031-offset')
    const partnerBuy = result.caseResults.find(caseResult => caseResult.caseId === '2031-partner-buy-ip')
    const partnerBuyEtf = result.caseResults.find(caseResult => caseResult.caseId === '2031-partner-buy-ip-etf')
    const youBuy = result.caseResults.find(caseResult => caseResult.caseId === '2031-you-buy-ip')
    const youBuyEtf = result.caseResults.find(caseResult => caseResult.caseId === '2031-you-buy-ip-etf')
    const bothBuy = result.caseResults.find(caseResult => caseResult.caseId === '2031-both-buy-ip')
    const bothBuyEtf = result.caseResults.find(caseResult => caseResult.caseId === '2031-both-buy-ip-etf')

    expect(offset.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-partner-ip')).toBeUndefined()
    expect(offset.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-you-ip')).toBeUndefined()
    expect(partnerBuy.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-partner-ip')).toBeTruthy()
    expect(partnerBuy.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-you-ip')).toBeUndefined()
    expect(partnerBuyEtf.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-partner-ip')).toBeTruthy()
    expect(partnerBuyEtf.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-you-ip')).toBeUndefined()
    expect(youBuy.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-you-ip')).toBeTruthy()
    expect(youBuy.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-partner-ip')).toBeUndefined()
    expect(youBuyEtf.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-you-ip')).toBeTruthy()
    expect(youBuyEtf.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-partner-ip')).toBeUndefined()
    expect(bothBuy.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-partner-ip')).toBeTruthy()
    expect(bothBuy.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-you-ip')).toBeTruthy()
    expect(bothBuyEtf.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-partner-ip')).toBeTruthy()
    expect(bothBuyEtf.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-you-ip')).toBeTruthy()
  })

  it('seeds starting liquid capital into offset and ETF strategies differently', () => {
    const result = calculateStrategyCases(buildState())
    const offset = result.caseResults.find(caseResult => caseResult.caseId === '2031-offset')
    const etf = result.caseResults.find(caseResult => caseResult.caseId === '2031-etf')

    expect(offset.startingLiquidCapital).toBe(150000)
    expect(offset.annualRows[0].liquidCash).toBeGreaterThan(0)
    expect(etf.annualRows[0].etfBalance).toBeGreaterThan(150000)
    expect(etf.annualRows[0].liquidCash).toBeLessThanOrEqual(0)
  })

  it('routes post-purchase surplus into ETFs for buy-IP ETF variants', () => {
    const result = calculateStrategyCases(buildState())
    const partnerBuy = result.caseResults.find(caseResult => caseResult.caseId === '2036-partner-buy-ip')
    const partnerBuyEtf = result.caseResults.find(caseResult => caseResult.caseId === '2036-partner-buy-ip-etf')

    expect(partnerBuyEtf.annualRows.some(row => row.year >= 2027 && row.etfBalance > 0)).toBe(true)
    expect(partnerBuyEtf.annualRows.find(row => row.year === 2036)?.etfBalance).toBeGreaterThan(0)
    expect(partnerBuyEtf.annualRows.find(row => row.year === 2036)?.liquidCash)
      .toBeLessThan(partnerBuy.annualRows.find(row => row.year === 2036)?.liquidCash ?? Infinity)
  })

  it('automatically redraws the deposit and increases debt on the source property only in the relevant strategy', () => {
    const result = calculateStrategyCases(buildState())
    const offsetCase = result.caseResults.find(caseResult => caseResult.caseId === '2031-offset')
    const partnerBuyCase = result.caseResults.find(caseResult => caseResult.caseId === '2031-partner-buy-ip')
    const youBuyCase = result.caseResults.find(caseResult => caseResult.caseId === '2031-you-buy-ip')
    const bothBuyCase = result.caseResults.find(caseResult => caseResult.caseId === '2031-both-buy-ip')

    const partnerFuture = partnerBuyCase.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-partner-ip')
    const bothPartnerFuture = bothBuyCase.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-partner-ip')
    const bothYouFuture = bothBuyCase.propertySnapshots.find(snapshot => snapshot.propertyId === 'future-you-ip')
    const partnerSourceOffset = offsetCase.propertySnapshots.find(snapshot => snapshot.propertyId === 'existing-partner-ip')
    const partnerSourceBuy = partnerBuyCase.propertySnapshots.find(snapshot => snapshot.propertyId === 'existing-partner-ip')
    const partnerSourceBoth = bothBuyCase.propertySnapshots.find(snapshot => snapshot.propertyId === 'existing-partner-ip')
    const yourSourceOffset = offsetCase.propertySnapshots.find(snapshot => snapshot.propertyId === 'existing-you-ip')
    const yourSourceBuy = youBuyCase.propertySnapshots.find(snapshot => snapshot.propertyId === 'existing-you-ip')
    const yourSourceBoth = bothBuyCase.propertySnapshots.find(snapshot => snapshot.propertyId === 'existing-you-ip')

    expect(partnerFuture.requiredRedraw).toBeCloseTo(160000, 5)
    expect(partnerFuture.redrawUsed).toBeCloseTo(160000, 5)
    expect(partnerFuture.redrawShortfall).toBe(0)
    expect(partnerFuture.fundingSourcePropertyName).toBe("Partner's IP")
    expect(bothPartnerFuture.redrawUsed).toBeCloseTo(160000, 5)
    expect(bothYouFuture.redrawUsed).toBeCloseTo(140000, 5)
    expect(partnerSourceBuy.remainingDebtAtPurchase).toBeGreaterThan(partnerSourceOffset.remainingDebtAtPurchase)
    expect(yourSourceBuy.remainingDebtAtPurchase).toBeGreaterThan(yourSourceOffset.remainingDebtAtPurchase)
    expect(partnerSourceBoth.remainingDebtAtPurchase).toBeGreaterThan(partnerSourceOffset.remainingDebtAtPurchase)
    expect(yourSourceBoth.remainingDebtAtPurchase).toBeGreaterThan(yourSourceOffset.remainingDebtAtPurchase)
  })

  it('reduces sale-year CGT when the selling owner works less in the sale year', () => {
    const reduced = calculateStrategyCases(buildState())
    const normal = calculateStrategyCases(buildState({
      people: [
        buildState().people[0],
        {
          ...buildState().people[1],
          sellIncomeMode: 'normal'
        }
      ]
    }))

    const reducedSellCase = reduced.caseResults.find(caseResult => caseResult.caseId === '2031-sell-ip')
    const normalSellCase = normal.caseResults.find(caseResult => caseResult.caseId === '2031-sell-ip')

    expect(reducedSellCase.totalCgtToPurchaseDate).toBeLessThan(normalSellCase.totalCgtToPurchaseDate)
  })

  it('uses a property-level 33% CGT discount override in sale calculations', () => {
    const baseState = buildState()
    const defaultResult = calculateStrategyCases(baseState)
    const overrideResult = calculateStrategyCases(buildState({
      properties: baseState.properties.map(property => {
        if (property.id !== 'existing-partner-ip') return property
        return {
          ...property,
          inputs: {
            ...property.inputs,
            cgtDiscountOverride: '0.33'
          }
        }
      })
    }))

    const defaultSellCase = defaultResult.caseResults.find(caseResult => caseResult.caseId === '2031-sell-ip')
    const overrideSellCase = overrideResult.caseResults.find(caseResult => caseResult.caseId === '2031-sell-ip')

    expect(overrideSellCase.totalCgtToPurchaseDate).toBeGreaterThan(defaultSellCase.totalCgtToPurchaseDate)
  })

  it('flags buy-IP funding shortfalls when redraw capacity or liquid capital are insufficient', () => {
    const result = calculateStrategyCases(buildState({
      householdGoal: {
        ...buildState().householdGoal,
        startingLiquidCapital: 1000
      },
      properties: buildState().properties.map(property => {
        if (property.id === 'existing-partner-ip') {
          return {
            ...property,
            inputs: {
              ...property.inputs,
              maxRedrawLvr: 55
            }
          }
        }
        if (property.id === 'future-partner-ip') {
          return {
            ...property,
            inputs: {
              ...property.inputs,
              buyersAgentFees: 120000
            }
          }
        }
        return property
      })
    }))
    const partnerBuyCase = result.caseResults.find(caseResult => caseResult.caseId === '2031-partner-buy-ip')

    expect(partnerBuyCase.buyStrategyFeasible).toBe(false)
    expect(partnerBuyCase.redrawShortfallAtPurchases).toBeGreaterThan(0)
    expect(partnerBuyCase.liquidCapitalShortfallAtPurchases).toBeGreaterThan(0)
  })

  it('does not overgrow existing properties by an extra year', () => {
    const result = calculateStrategyCases(buildState())
    const case2036 = result.caseResults.find(caseResult => caseResult.caseId === '2036-offset')
    const property = case2036.propertySnapshots.find(snapshot => snapshot.propertyId === 'existing-partner-ip')
    const expected = 950000 * Math.pow(1.05, 10)

    expect(property.valueAtPurchase).toBeCloseTo(expected, 5)
    expect(property.remainingDebtAtPurchase).toBeGreaterThan(0)
    expect(case2036.remainingDebtAtPurchase).toBeGreaterThan(0)
  })
})
