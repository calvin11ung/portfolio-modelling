export function resolvePropertyCgtDiscount(overrideValue, householdDiscount = 0.5) {
  if (overrideValue == null || overrideValue === '' || overrideValue === 'inherit') {
    return householdDiscount
  }

  const parsed = typeof overrideValue === 'number'
    ? overrideValue
    : parseFloat(overrideValue)

  return Number.isFinite(parsed) ? parsed : householdDiscount
}
