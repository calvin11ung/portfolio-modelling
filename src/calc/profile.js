import { totalTax } from './tax.js'

function growthFactor(ratePct = 0, year = 1) {
  return Math.pow(1 + ratePct / 100, Math.max(0, year - 1))
}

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
