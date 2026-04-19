// ============ IRR (Newton-Raphson) ============
export function calcIRR(cashFlows, guess = 0.08) {
  const maxIter = 200
  const tol = 1e-7
  let rate = guess

  for (let i = 0; i < maxIter; i++) {
    let npv = 0, dnpv = 0
    for (let t = 0; t < cashFlows.length; t++) {
      const denom = Math.pow(1 + rate, t)
      npv += cashFlows[t] / denom
      if (t > 0) dnpv -= t * cashFlows[t] / (denom * (1 + rate))
    }
    if (Math.abs(npv) < tol) return rate
    if (dnpv === 0) return NaN
    const newRate = rate - npv / dnpv
    if (!isFinite(newRate)) return NaN
    rate = Math.max(-0.99, Math.min(5, newRate))
  }
  return rate
}
