import { Chart } from 'chart.js/auto'
import { fmt, fmtShort, fmtPct, $, $s } from '../utils/format.js'

const charts = {}

const cc = {
  accent: '#c9a961',
  pos:    '#8fb87a',
  neg:    '#c47a6b',
  text:   '#f5ede0',
  muted:  '#a89985',
  grid:   '#2a2318'
}

const PROP_COLORS = ['#c9a961','#8fb87a','#7a9fc4','#c47a6b','#a07ac4','#7ac4b8','#c4a07a','#6b9e6b']

function baseScaleX() {
  return { ticks: {color: cc.muted, font: {family: 'JetBrains Mono', size: 10}}, grid: {color: cc.grid, drawBorder: false} }
}
function baseScaleY(prefix = '$') {
  return { ticks: {color: cc.muted, font: {family: 'JetBrains Mono', size: 10}, callback: v => prefix + fmtShort(v)}, grid: {color: cc.grid, drawBorder: false} }
}
function baseTooltip(valueFmt) {
  return {
    backgroundColor: '#17130d', borderColor: '#3a2f20', borderWidth: 1,
    titleColor: cc.text, bodyColor: cc.text,
    titleFont: {family: 'Geist', weight: '500'},
    bodyFont: {family: 'JetBrains Mono', size: 12},
    padding: 12,
    callbacks: valueFmt ? {label: ctx => ctx.dataset.label + ': ' + valueFmt(ctx.parsed.y != null ? ctx.parsed.y : ctx.parsed)} : {}
  }
}

function setLabel(id, name) {
  const el = document.getElementById(id)
  if (el) el.textContent = name ? name + ' — ' : ''
}

// ============ PORTFOLIO ============

export function renderPortfolio(portfolio, propertyResults, properties, onSelectProperty) {
  if (!portfolio || properties.length === 0) {
    document.getElementById('portfolio-summary').innerHTML = `
      <div class="stat"><div class="stat-label">No properties</div>
      <div class="stat-value" style="font-size:14px;color:var(--text-muted)">Add a property using the sidebar to get started</div></div>`
    document.getElementById('profile-summary').innerHTML = ''
    document.getElementById('portfolio-table-wrap').innerHTML = ''
    if (charts['portfolio-equity']) { charts['portfolio-equity'].destroy(); delete charts['portfolio-equity'] }
    return
  }

  const totalEquity = portfolio.totalEquityFinal
  const totalCF     = portfolio.totalCumulativeCF
  const totalProfit = portfolio.totalProfit
  const meanIRR     = portfolio.meanIRR

  document.getElementById('portfolio-summary').innerHTML = `
    <div class="stat">
      <div class="stat-label">Properties</div>
      <div class="stat-value">${properties.length}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Combined net proceeds (at sale)</div>
      <div class="stat-value ${totalEquity >= 0 ? 'pos' : 'neg'}">${$s(totalEquity)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Combined cashflow</div>
      <div class="stat-value ${totalCF >= 0 ? 'pos' : 'neg'}">${$s(totalCF)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Total profit</div>
      <div class="stat-value ${totalProfit >= 0 ? 'pos' : 'neg'}">${$s(totalProfit)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Mean IRR</div>
      <div class="stat-value accent">${fmtPct(meanIRR)}</div>
      <div class="stat-sub">arithmetic mean — approx.</div>
    </div>
  `

  document.getElementById('profile-summary').innerHTML = `
    <div class="stat">
      <div class="stat-label">After-tax income (Y1)</div>
      <div class="stat-value accent">${$s(portfolio.profileSummary.afterTaxIncome)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Living costs (Y1)</div>
      <div class="stat-value neg">${$s(-portfolio.profileSummary.livingExpenses)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Surplus before properties</div>
      <div class="stat-value ${portfolio.profileSummary.surplusBeforeProperties >= 0 ? 'pos' : 'neg'}">${$s(portfolio.profileSummary.surplusBeforeProperties)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Surplus after portfolio</div>
      <div class="stat-value ${portfolio.profileSummary.surplusAfterPortfolio >= 0 ? 'pos' : 'neg'}">${$s(portfolio.profileSummary.surplusAfterPortfolio)}</div>
    </div>
  `

  const rows = properties.map((p, i) => {
    const r = propertyResults[i]
    if (!r) return ''
    const last = r.yearData[r.yearData.length - 1]
    const equity = r.sale.netSaleProceeds
    const cf = r.returns.cumulativeCashFlow
    const irr = r.returns.irr
    const profit = r.returns.totalProfit
    return `<tr class="portfolio-row" data-id="${p.id}" style="cursor:pointer">
      <td style="text-align:left;color:var(--text)">${escapeHtml(p.name || 'Unnamed')}</td>
      <td><span class="badge badge-${p.mode}" style="font-size:10px">${p.mode === 'owning' ? 'Own' : 'Buying'}</span></td>
      <td>${$(last?.propertyValue ?? 0)}</td>
      <td>${$(equity)}</td>
      <td class="${cf >= 0 ? 'num-pos' : 'num-neg'}">${$(cf)}</td>
      <td class="accent-cell">${fmtPct(irr)}</td>
      <td class="${profit >= 0 ? 'num-pos' : 'num-neg'}">${$(profit)}</td>
    </tr>`
  }).join('')

  document.getElementById('portfolio-table-wrap').innerHTML = `
    <table>
      <thead><tr>
        <th style="text-align:left">Property</th>
        <th>Mode</th>
        <th>Value at Y<sub>n</sub></th>
        <th>Net proceeds</th>
        <th>Cumul. CF</th>
        <th>IRR</th>
        <th>Total profit</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`

  // Wire row clicks
  document.querySelectorAll('.portfolio-row').forEach(row => {
    row.addEventListener('click', () => onSelectProperty(row.dataset.id))
  })

  // Combined equity chart
  const labels = ['Y0', ...portfolio.yearData.map(d => 'Y' + d.year)]

  const datasets = properties.map((p, i) => {
    const r = propertyResults[i]
    const color = PROP_COLORS[i % PROP_COLORS.length]
    const equityHistory = [r.upfront.initialEquity, ...r.yearData.map(d => d.equity)]
    equityHistory[equityHistory.length - 1] = r.sale.netSaleProceeds
    return {
      label: p.name || 'Property ' + (i + 1),
      data: equityHistory,
      borderColor: color,
      backgroundColor: color + '22',
      fill: true, tension: 0.25, borderWidth: 2, pointRadius: 2.5, pointBackgroundColor: color
    }
  })

  const ctx = document.getElementById('chart-portfolio-equity')
  if (charts['portfolio-equity']) charts['portfolio-equity'].destroy()
  charts['portfolio-equity'] = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: {labels: {color: cc.muted, font: {family: 'Geist', size: 11}, padding: 14, usePointStyle: true}, position: 'bottom'},
        tooltip: baseTooltip(v => '$' + fmt(v))
      },
      scales: {x: baseScaleX(), y: baseScaleY()}
    }
  })
}

// ============ CASH FLOW ============

export function renderCashFlow(result, inp, propertyName) {
  setLabel('tab-label-cashflow', propertyName)

  const avg = result.returns.cumulativeCashFlow / inp.years
  const worst = Math.min(...result.yearData.map(d => d.cashFlow))
  const firstPos = result.yearData.findIndex(d => d.cashFlow >= 0) + 1
  const household = result.household

  document.getElementById('cashflow-stats').innerHTML = `
    <div class="stat">
      <div class="stat-label">Avg annual cash flow</div>
      <div class="stat-value ${avg >= 0 ? 'pos' : 'neg'}">${$(avg)}</div>
      <div class="stat-sub">${avg >= 0 ? 'positive' : 'topped up from salary'}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Worst year</div>
      <div class="stat-value ${worst >= 0 ? 'pos' : 'neg'}">${$(worst)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Cash-flow positive from</div>
      <div class="stat-value accent">${firstPos > 0 ? 'Year ' + firstPos : 'Not in projection'}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Cumulative (${inp.years}yr)</div>
      <div class="stat-value ${result.returns.cumulativeCashFlow >= 0 ? 'pos' : 'neg'}">${$(result.returns.cumulativeCashFlow)}</div>
    </div>
  `

  if (result.upfront.isOwning) {
    const currentVal = result.upfront.loanAmount + result.upfront.initialEquity
    document.getElementById('upfront-panel').innerHTML = `
      <div class="upfront-item"><div class="ul">Current equity</div><div class="uv">${$(result.upfront.initialEquity)}</div></div>
      <div class="upfront-item"><div class="ul">Loan balance</div><div class="uv">${$(result.upfront.loanAmount)}</div></div>
      <div class="upfront-item"><div class="ul">Current value</div><div class="uv" style="color:var(--accent)">${$(currentVal)}</div></div>
    `
  } else {
    document.getElementById('upfront-panel').innerHTML = `
      <div class="upfront-item"><div class="ul">Deposit</div><div class="uv">${$(result.upfront.deposit)}</div></div>
      <div class="upfront-item"><div class="ul">Stamp duty</div><div class="uv">${$(result.upfront.stampDuty)}</div></div>
      <div class="upfront-item"><div class="ul">Legals + inspections</div><div class="uv">${$(result.upfront.legals + result.upfront.inspections)}</div></div>
      <div class="upfront-item"><div class="ul">Buyer's agent fees</div><div class="uv">${$(result.upfront.buyersAgentFees)}</div></div>
      <div class="upfront-item"><div class="ul">LMI</div><div class="uv">${$(result.upfront.lmi)}</div></div>
      <div class="upfront-item"><div class="ul">Total cash required</div><div class="uv" style="color:var(--accent)">${$(result.upfront.totalCashIn)}</div></div>
      <div class="upfront-item"><div class="ul">Loan amount</div><div class="uv">${$(result.upfront.loanAmount)}</div></div>
    `
  }

  document.getElementById('household-impact-stats').innerHTML = `
    <div class="stat">
      <div class="stat-label">Year 1 top-up from salary</div>
      <div class="stat-value ${household.year1TopUp > 0 ? 'neg' : 'pos'}">${$s(-household.year1TopUp)}</div>
      <div class="stat-sub">${household.year1TopUp > 0 ? 'cash needed after rent, tax, and loan payments' : 'property carries itself in year 1'}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Share of take-home pay</div>
      <div class="stat-value accent">${fmtPct(household.year1TakeHomeShare)}</div>
      <div class="stat-sub">year 1 top-up as a share of after-tax income</div>
    </div>
    <div class="stat">
      <div class="stat-label">Worst household surplus</div>
      <div class="stat-value ${household.worstSurplus >= 0 ? 'pos' : 'neg'}">${$s(household.worstSurplus)}</div>
      <div class="stat-sub">year ${household.worstYear} after living costs and this property</div>
    </div>
    <div class="stat">
      <div class="stat-label">Self-funding from</div>
      <div class="stat-value accent">${household.firstSelfFundingYear ? 'Year ' + household.firstSelfFundingYear : 'Not in projection'}</div>
      <div class="stat-sub">first year the property is cash-flow positive</div>
    </div>
  `

  const householdCtx = document.getElementById('chart-household-surplus')
  if (charts.householdSurplus) charts.householdSurplus.destroy()
  charts.householdSurplus = new Chart(householdCtx, {
    type: 'line',
    data: {
      labels: household.yearData.map(d => 'Y' + d.year),
      datasets: [
        {
          label: 'Surplus before property',
          data: household.yearData.map(d => d.surplusBeforeProperties),
          borderColor: '#7a9fc4',
          backgroundColor: 'transparent',
          fill: false,
          tension: 0.25,
          borderWidth: 2,
          pointRadius: 2.5,
          pointBackgroundColor: '#7a9fc4'
        },
        {
          label: 'Surplus after property',
          data: household.yearData.map(d => d.surplusAfterProperty),
          borderColor: cc.accent,
          backgroundColor: 'rgba(201,169,97,0.12)',
          fill: true,
          tension: 0.25,
          borderWidth: 2,
          pointRadius: 2.5,
          pointBackgroundColor: cc.accent
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {labels: {color: cc.muted, font: {family: 'Geist', size: 11}, padding: 14, usePointStyle: true}, position: 'bottom'},
        tooltip: baseTooltip(v => '$' + fmt(v, {sign: true}))
      },
      scales: {x: baseScaleX(), y: baseScaleY()}
    }
  })

  const tbody = document.querySelector('#cashflow-table tbody')
  tbody.innerHTML = result.yearData.map(d => `
    <tr>
      <td>${d.year}</td>
      <td>${fmt(d.rent)}</td>
      <td>${fmt(d.expenses)}</td>
      <td>${fmt(d.interest)}</td>
      <td>${fmt(d.principal)}</td>
      <td>${fmt(d.deprec)}</td>
      <td class="${d.taxBenefit >= 0 ? 'num-pos' : 'num-neg'}">${fmt(d.taxBenefit, {sign: true})}</td>
      <td class="${d.cashFlow >= 0 ? 'num-pos' : 'num-neg'}">${fmt(d.cashFlow, {sign: true})}</td>
      <td class="${d.cumulativeCashFlow >= 0 ? 'num-pos' : 'num-neg'}">${fmt(d.cumulativeCashFlow, {sign: true})}</td>
    </tr>
  `).join('')

  const ctx = document.getElementById('chart-cashflow')
  if (charts.cashflow) charts.cashflow.destroy()
  charts.cashflow = new Chart(ctx, {
    data: {
      labels: result.yearData.map(d => 'Y' + d.year),
      datasets: [
        {type: 'bar',  label: 'Rent',        data: result.yearData.map(d => d.rent),                      backgroundColor: '#8fb87a', stack: 'in'},
        {type: 'bar',  label: 'Tax benefit',  data: result.yearData.map(d => Math.max(0, d.taxBenefit)),  backgroundColor: '#c9a961', stack: 'in'},
        {type: 'bar',  label: 'Expenses',     data: result.yearData.map(d => -d.expenses),                 backgroundColor: '#6b4a40', stack: 'out'},
        {type: 'bar',  label: 'Interest',     data: result.yearData.map(d => -d.interest),                 backgroundColor: '#97594c', stack: 'out'},
        {type: 'bar',  label: 'Principal',    data: result.yearData.map(d => -d.principal),                backgroundColor: '#c47a6b', stack: 'out'},
        {type: 'line', label: 'Net cash',     data: result.yearData.map(d => d.cashFlow),
          borderColor: '#f5ede0', backgroundColor: '#f5ede0', borderWidth: 2, pointRadius: 3, tension: 0.25, fill: false}
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: {labels: {color: cc.muted, font: {family: 'Geist', size: 11}, padding: 14, usePointStyle: true, pointStyle: 'rect'}, position: 'bottom'},
        tooltip: baseTooltip(v => '$' + fmt(v, {sign: true}))
      },
      scales: {x: {...baseScaleX(), stacked: true}, y: {...baseScaleY(), stacked: true}}
    }
  })
}

// ============ SALE ============

export function renderSale(result, inp, globalInputs, propertyName) {
  setLabel('tab-label-sale', propertyName)
  const startingCapitalLabel = result.upfront.isOwning ? 'Starting equity today' : 'Initial cash invested'

  document.getElementById('sale-stats').innerHTML = `
    <div class="stat">
      <div class="stat-label">Projected sale price</div>
      <div class="stat-value">${$s(result.sale.saleValue)}</div>
      <div class="stat-sub">Y${inp.years} @ ${inp.capitalGrowth.toFixed(1)}% p.a.</div>
    </div>
    <div class="stat">
      <div class="stat-label">Capital gain (ATO)</div>
      <div class="stat-value ${result.sale.capitalGain >= 0 ? 'pos' : 'neg'}">${$s(result.sale.capitalGain)}</div>
      <div class="stat-sub">after Div 43 clawback</div>
    </div>
    <div class="stat">
      <div class="stat-label">CGT payable</div>
      <div class="stat-value neg">${$s(result.sale.cgt)}</div>
      <div class="stat-sub">${globalInputs.cgtDiscount > 0 ? Math.round(globalInputs.cgtDiscount * 100) + '% discount applied' : 'no discount'}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Net cash from sale</div>
      <div class="stat-value accent">${$s(result.sale.netSaleProceeds)}</div>
    </div>
  `

  const cumCF = result.returns.cumulativeCashFlow
  document.getElementById('sale-breakdown').innerHTML = `
    <div class="waterfall-row"><span class="label">Sale price</span><span>${$(result.sale.saleValue)}</span></div>
    <div class="waterfall-row sub"><span class="label">– Selling costs (${inp.sellingCostsPct}%)</span><span>−${$(result.sale.sellingCosts)}</span></div>
    <div class="waterfall-row sub"><span class="label">– Loan payout</span><span>−${$(result.sale.loanPayout)}</span></div>
    <div class="waterfall-row"><span class="label">Gross proceeds</span><span>${$(result.sale.grossProceeds)}</span></div>
    <div class="waterfall-row sub"><span class="label">Cost base (incl. Div 43 clawback of ${$(result.sale.cumulativeDiv43)})</span><span>${$(result.sale.costBase)}</span></div>
    <div class="waterfall-row sub"><span class="label">Capital gain</span><span>${$(result.sale.capitalGain)}</span></div>
    <div class="waterfall-row sub"><span class="label">Gain after ${Math.round(globalInputs.cgtDiscount * 100)}% CGT discount</span><span>${$(result.sale.discountedGain)}</span></div>
    <div class="waterfall-row sub"><span class="label">– CGT (marginal, accurate method)</span><span>−${$(result.sale.cgt)}</span></div>
    <div class="waterfall-row total"><span class="label">Net sale proceeds</span><span>${$(result.sale.netSaleProceeds)}</span></div>
    <div class="waterfall-row sub"><span class="label">– ${startingCapitalLabel}</span><span>−${$(result.upfront.totalCashIn)}</span></div>
    <div class="waterfall-row sub"><span class="label">${cumCF >= 0 ? '+' : '–'} Cumulative holding cash flow</span><span>${cumCF >= 0 ? '+' : '−'}${$(Math.abs(cumCF))}</span></div>
    <div class="waterfall-row total"><span class="label">Total profit on the deal</span><span>${result.returns.totalProfit >= 0 ? '+' : '−'}${$(Math.abs(result.returns.totalProfit))}</span></div>
  `

  const steps = [
    {name: 'Sale price',    val: result.sale.saleValue,       type: 'start'},
    {name: 'Selling costs', val: -result.sale.sellingCosts,   type: 'neg'},
    {name: 'Loan payout',   val: -result.sale.loanPayout,     type: 'neg'},
    {name: 'CGT',           val: -result.sale.cgt,            type: 'neg'},
    {name: 'Net proceeds',  val: result.sale.netSaleProceeds, type: 'total'}
  ]
  let running = 0
  const barData = steps.map(s => {
    if (s.type === 'start')      { running = s.val; return [0, s.val] }
    else if (s.type === 'total') { return [0, s.val] }
    else { const start = running; running += s.val; return [Math.min(start, running), Math.max(start, running)] }
  })
  const colors = steps.map(s => s.type === 'start' ? cc.accent : s.type === 'total' ? cc.pos : '#97594c')

  const ctx = document.getElementById('chart-waterfall')
  if (charts.waterfall) charts.waterfall.destroy()
  charts.waterfall = new Chart(ctx, {
    type: 'bar',
    data: {labels: steps.map(s => s.name), datasets: [{data: barData, backgroundColor: colors, borderRadius: 2, borderSkipped: false}]},
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {legend: {display: false}, tooltip: {...baseTooltip(), callbacks: {label: ctx => $(steps[ctx.dataIndex].val)}}},
      scales: {x: baseScaleX(), y: baseScaleY()}
    }
  })
}

// ============ RETURNS ============

export function renderReturns(result, inp, globalInputs, propertyName) {
  setLabel('tab-label-returns', propertyName)

  const e = result.etf
  const delta = result.returns.totalProfit - e.profit
  const ddPct = (globalInputs.etfDrawdownPct ?? 3.5).toFixed(1)
  const cashSeriesLabel = result.upfront.isOwning ? 'Starting equity + top-ups' : 'Cumulative cash invested'

  document.getElementById('returns-stats').innerHTML = `
    <div class="stat">
      <div class="stat-label">Property IRR (after tax)</div>
      <div class="stat-value accent">${fmtPct(result.returns.irr)}</div>
      <div class="stat-sub">annualised, post-CGT</div>
    </div>
    <div class="stat">
      <div class="stat-label">ETF IRR (after tax)</div>
      <div class="stat-value">${fmtPct(e.irr)}</div>
      <div class="stat-sub">${globalInputs.etfDistYield.toFixed(1)}% yield + ${globalInputs.etfCapitalGrowth.toFixed(1)}% growth</div>
    </div>
    <div class="stat">
      <div class="stat-label">Property total profit</div>
      <div class="stat-value ${result.returns.totalProfit >= 0 ? 'pos' : 'neg'}">${$s(result.returns.totalProfit)}</div>
      <div class="stat-sub">${inp.years}yr hold, net of everything</div>
    </div>
    <div class="stat">
      <div class="stat-label">ETF portfolio value</div>
      <div class="stat-value ${e.profit >= 0 ? 'pos' : 'neg'}">${$s(e.portfolioBalance)}</div>
      <div class="stat-sub">${delta >= 0 ? 'property profit wins by ' : 'ETF profit wins by '}${$s(Math.abs(delta))}</div>
    </div>
  `

  const ddEl = document.getElementById('etf-drawdown-panel')
  if (ddEl) {
    ddEl.innerHTML = `
      <h4 style="margin:0 0 10px;color:var(--accent);font-size:0.85rem;letter-spacing:0.05em;text-transform:uppercase">Drawdown at ${ddPct}%/yr — year ${inp.years + 1} projection</h4>
      <div class="waterfall-row"><span class="label">Portfolio at end of hold</span><span>${$(e.portfolioBalance)}</span></div>
      <div class="waterfall-row sub"><span class="label">Target withdrawal (${ddPct}%)</span><span>${$(e.targetWithdrawal)}</span></div>
      <div class="waterfall-row sub"><span class="label">From distributions (after tax)</span><span>${$(e.incomeFromDistributions)}</span></div>
      <div class="waterfall-row sub"><span class="label">From parcel sales (after CGT)</span><span>${$(e.incomeFromParcels)}</span></div>
      <div class="waterfall-row sub"><span class="label">CGT on parcels sold</span><span style="color:var(--neg)">−${$(e.annualCGT)}</span></div>
      <div class="waterfall-row total"><span class="label">Net annual income</span><span>${$(e.annualIncome)}</span></div>
      <div class="waterfall-row sub"><span class="label">Portfolio after Y${inp.years + 1} (still growing)</span><span>${$(e.portfolioAfterDD)}</span></div>
    `
  }

  const etfLine = e.balanceHistory.slice()
  const cumCashInvested = [result.upfront.totalCashIn]
  let runningCash = result.upfront.totalCashIn
  result.yearData.forEach(d => {
    if (d.cashFlow < 0) runningCash += -d.cashFlow
    cumCashInvested.push(runningCash)
  })

  const equityStart = result.upfront.initialEquity
  const propertyEquity = [equityStart, ...result.yearData.map(d => d.equity)]
  propertyEquity[propertyEquity.length - 1] = result.sale.netSaleProceeds

  const ctx = document.getElementById('chart-equity')
  if (charts.equity) charts.equity.destroy()
  charts.equity = new Chart(ctx, {
    type: 'line',
    data: {
      labels: ['Y0', ...result.yearData.map(d => 'Y' + d.year)],
      datasets: [
        {label: 'Property net walk-away', data: propertyEquity,
          borderColor: cc.accent, backgroundColor: 'rgba(201,169,97,0.12)',
          fill: true, tension: 0.25, borderWidth: 2, pointRadius: 2.5, pointBackgroundColor: cc.accent},
        {label: `ETF portfolio (${ddPct}% drawdown)`, data: etfLine,
          borderColor: cc.pos, backgroundColor: 'transparent',
          fill: false, tension: 0.25, borderWidth: 2, pointRadius: 2.5, pointBackgroundColor: cc.pos},
        {label: cashSeriesLabel, data: cumCashInvested,
          borderColor: cc.neg, borderDash: [5, 4], backgroundColor: 'transparent',
          fill: false, tension: 0.1, borderWidth: 2, pointRadius: 2, pointBackgroundColor: cc.neg}
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: {labels: {color: cc.muted, font: {family: 'Geist', size: 11}, padding: 14, usePointStyle: true}, position: 'bottom'},
        tooltip: baseTooltip(v => '$' + fmt(v))
      },
      scales: {x: baseScaleX(), y: baseScaleY()}
    }
  })
}

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
