import { totalTax } from './tax.js'

function growthFactor(ratePct = 0, year = 1) {
  return Math.pow(1 + ratePct / 100, Math.max(0, year - 1))
}

// Legacy single-income helpers kept for the original property model tests.
export function projectSalary(globalInputs, year) {
  return (globalInputs.salary ?? 0) * growthFactor(globalInputs.salaryGrowth, year)
}

export function projectLivingExpenses(globalInputs, year) {
  return (globalInputs.livingExpenses ?? 0) * growthFactor(globalInputs.livingExpenseInflation, year)
}

export function projectProfileYear(globalInputs, year) {
  const salary = projectSalary(globalInputs, year)
  const incomeTax = totalTax(salary)
  const afterTaxIncome = salary - incomeTax
  const livingExpenses = projectLivingExpenses(globalInputs, year)

  return {
    year,
    salary,
    incomeTax,
    afterTaxIncome,
    livingExpenses,
    surplusBeforeProperties: afterTaxIncome - livingExpenses
  }
}

export function projectPersonSalary(person, year, options = {}) {
  const { saleYear = null, saleMode = 'normal' } = options
  const baseline = (person.salary ?? 0) * growthFactor(person.salaryGrowth, year)
  if (saleYear !== year || saleMode !== 'reduced') return baseline

  const reducedBase = person.reducedSalary ?? baseline
  return reducedBase * growthFactor(person.salaryGrowth, year)
}

export function projectHouseholdLivingExpenses(goal, year) {
  return (goal.livingExpenses ?? 0) * growthFactor(goal.livingExpenseInflation, year)
}

export function projectHouseholdProfile(people, goal, year, options = {}) {
  const peopleYear = people.map(person => {
    const saleMode = options.saleIncomeModes?.[person.id] ?? 'normal'
    const saleYear = options.saleYears?.[person.id] ?? null
    const salary = projectPersonSalary(person, year, { saleYear, saleMode })
    const incomeTax = totalTax(salary)
    return {
      id: person.id,
      name: person.name,
      salary,
      incomeTax,
      afterTaxIncome: salary - incomeTax
    }
  })

  const livingExpenses = projectHouseholdLivingExpenses(goal, year)
  const householdAfterTaxIncome = peopleYear.reduce((sum, person) => sum + person.afterTaxIncome, 0)

  return {
    year,
    people: peopleYear,
    livingExpenses,
    householdAfterTaxIncome,
    surplusBeforeProperties: householdAfterTaxIncome - livingExpenses
  }
}
