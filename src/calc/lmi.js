// ============ LMI ============
export function estimateLMI(loanAmount, depositPct) {
  const lvr = 100 - depositPct
  if (lvr <= 80) return 0
  let rate
  if (lvr <= 85)      rate = 0.010
  else if (lvr <= 90) rate = 0.018
  else if (lvr <= 95) rate = 0.030
  else                rate = 0.045
  return loanAmount * rate
}
