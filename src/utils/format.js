// ============ FORMATTING ============
export function fmt(n, opts = {}) {
  const {sign = false} = opts
  if (!isFinite(n)) return '—'
  const rounded = Math.round(n)
  const abs = Math.abs(rounded).toLocaleString('en-AU')
  if (rounded < 0) return '−' + abs
  return (sign && rounded > 0 ? '+' : '') + abs
}

export function fmtShort(n, sign = false) {
  if (!isFinite(n)) return '—'
  const abs = Math.abs(n)
  const pre = sign && n > 0 ? '+' : (n < 0 ? '−' : '')
  if (abs >= 1e6) return pre + (abs / 1e6).toFixed(2) + 'M'
  if (abs >= 1e3) return pre + (abs / 1e3).toFixed(0) + 'k'
  return pre + Math.round(abs)
}

export function fmtPct(n, dec = 1) {
  if (!isFinite(n)) return '—'
  return (n * 100).toFixed(dec) + '%'
}

export function $(n) { return '$' + fmt(n) }
export function $s(n) { return '$' + fmtShort(n) }
