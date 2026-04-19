// ============ LOAN AMORTISATION ============
export function amortiseLoan({principal, annualRate, termYears, type, ioYears, projectionYears}) {
  const monthlyRate = annualRate / 12
  const totalMonths = termYears * 12
  const ioMonths = (type === 'IO' ? ioYears : 0) * 12
  const piMonths = Math.max(1, totalMonths - ioMonths)

  const monthlyPI = monthlyRate === 0
    ? principal / piMonths
    : principal * (monthlyRate * Math.pow(1 + monthlyRate, piMonths)) / (Math.pow(1 + monthlyRate, piMonths) - 1)

  let balance = principal
  const years = []

  for (let y = 1; y <= projectionYears; y++) {
    let yearInterest = 0
    let yearPrincipal = 0
    for (let m = 1; m <= 12; m++) {
      const totalMonth = (y - 1) * 12 + m
      if (balance <= 0.01) break
      const interest = balance * monthlyRate
      let principalPayment = 0
      if (totalMonth > ioMonths) {
        principalPayment = Math.min(Math.max(0, monthlyPI - interest), balance)
      }
      balance -= principalPayment
      yearInterest += interest
      yearPrincipal += principalPayment
    }
    years.push({year: y, interest: yearInterest, principal: yearPrincipal, balance: Math.max(0, balance)})
  }
  return years
}
