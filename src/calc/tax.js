// ============ TAX (2024-25) ============
const TAX_BRACKETS = [
  {min: 0,      max: 18200,    rate: 0,    base: 0},
  {min: 18200,  max: 45000,    rate: 0.16, base: 0},
  {min: 45000,  max: 135000,   rate: 0.30, base: 4288},
  {min: 135000, max: 190000,   rate: 0.37, base: 31288},
  {min: 190000, max: Infinity, rate: 0.45, base: 51638}
]

export function calcIncomeTax(income) {
  if (income <= 0) return 0
  for (const b of TAX_BRACKETS) {
    if (income > b.min && income <= b.max) return b.base + (income - b.min) * b.rate
  }
  return 0
}

export function calcMedicareLevy(income) {
  if (income <= 27222) return 0
  if (income <= 34027) return (income - 27222) * 0.10 // phase-in
  return income * 0.02
}

export function totalTax(income) {
  return calcIncomeTax(income) + calcMedicareLevy(income)
}
