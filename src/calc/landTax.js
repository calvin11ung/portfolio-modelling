// ============ LAND TAX (individual investor, 2024-25 approx) ============
export function calcLandTax(state, lv) {
  if (!lv || lv <= 0) return 0
  switch(state) {
    case 'NSW':
      if (lv <= 1075000) return 0
      if (lv <= 6571000) return 100 + (lv - 1075000) * 0.016
      return 100 + 5496000*0.016 + (lv - 6571000) * 0.036
    case 'VIC':
      if (lv < 50000)   return 0
      if (lv < 100000)  return 500
      if (lv < 300000)  return 975
      if (lv < 600000)  return 1350  + (lv - 300000)  * 0.003
      if (lv < 1000000) return 2250  + (lv - 600000)  * 0.006
      if (lv < 1800000) return 4650  + (lv - 1000000) * 0.009
      if (lv < 3000000) return 11850 + (lv - 1800000) * 0.0165
      return 31650 + (lv - 3000000) * 0.0265
    case 'QLD':
      if (lv <= 600000)  return 0
      if (lv <= 1000000) return 500   + (lv - 600000)  * 0.01
      if (lv <= 3000000) return 4500  + (lv - 1000000) * 0.0165
      if (lv <= 5000000) return 37500 + (lv - 3000000) * 0.0125
      return 62500 + (lv - 5000000) * 0.0175
    case 'WA':
      if (lv < 300000)  return 0
      if (lv < 420000)  return (lv - 300000) * 0.0025
      if (lv < 1000000) return 300   + (lv - 420000)  * 0.009
      if (lv < 1800000) return 5520  + (lv - 1000000) * 0.018
      if (lv < 5000000) return 19920 + (lv - 1800000) * 0.02
      return 83920 + (lv - 5000000) * 0.0267
    case 'SA':
      if (lv < 732000)  return 0
      if (lv < 1176000) return (lv - 732000) * 0.005
      if (lv < 1711000) return 2220  + (lv - 1176000) * 0.01
      if (lv < 2738000) return 7570  + (lv - 1711000) * 0.02
      return 28110 + (lv - 2738000) * 0.024
    case 'TAS':
      if (lv < 100000) return 0
      if (lv < 500000) return 50 + (lv - 100000) * 0.0045
      return 1850 + (lv - 500000) * 0.015
    case 'ACT': {
      const fixed = 1462
      if (lv < 150000)  return fixed + lv * 0.0054
      if (lv < 275000)  return fixed + 810 + (lv - 150000) * 0.0062
      if (lv < 2000000) return fixed + 1585 + (lv - 275000) * 0.0114
      return fixed + 21250 + (lv - 2000000) * 0.0145
    }
    case 'NT': return 0
    default: return 0
  }
}

export function describeLandTaxPosition(state, lv) {
  if (!lv || lv <= 0) {
    return {
      state,
      currentLandValue: 0,
      thresholdApplied: null,
      nextThreshold: null,
      headroomToNextThreshold: null
    }
  }

  const bracketThresholds = {
    NSW: [1075000, 6571000],
    VIC: [50000, 100000, 300000, 600000, 1000000, 1800000, 3000000],
    QLD: [600000, 1000000, 3000000, 5000000],
    WA: [300000, 420000, 1000000, 1800000, 5000000],
    SA: [732000, 1176000, 1711000, 2738000],
    TAS: [100000, 500000],
    ACT: [150000, 275000, 2000000],
    NT: []
  }

  const thresholds = bracketThresholds[state] ?? []
  let thresholdApplied = null
  let nextThreshold = null

  thresholds.forEach(threshold => {
    if (lv >= threshold) thresholdApplied = threshold
    if (nextThreshold == null && lv < threshold) nextThreshold = threshold
  })

  return {
    state,
    currentLandValue: lv,
    thresholdApplied,
    nextThreshold,
    headroomToNextThreshold: nextThreshold != null ? nextThreshold - lv : null
  }
}
