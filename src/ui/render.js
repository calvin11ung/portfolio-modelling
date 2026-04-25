import { Chart } from 'chart.js/auto'
import { $, $s, fmt, fmtPct } from '../utils/format.js'

const charts = {}

const cc = {
  accent: '#c9a961',
  pos: '#8fb87a',
  neg: '#c47a6b',
  text: '#f5ede0',
  muted: '#a89985',
  grid: '#2a2318'
}

function destroyChart(key) {
  if (charts[key]) {
    charts[key].destroy()
    delete charts[key]
  }
}

function baseScaleX() {
  return {
    ticks: { color: cc.muted, font: { family: 'JetBrains Mono', size: 10 } },
    grid: { color: cc.grid, drawBorder: false }
  }
}

function baseScaleY(formatter = value => '$' + fmt(value)) {
  return {
    ticks: {
      color: cc.muted,
      font: { family: 'JetBrains Mono', size: 10 },
      callback: formatter
    },
    grid: { color: cc.grid, drawBorder: false }
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function usesHouseholdOffset(result) {
  return result?.strategyType !== 'etf'
}

function formatOffsetSaved(result, value) {
  if (!usesHouseholdOffset(result)) return '—'
  return $(value ?? 0)
}

function offsetSavedClass(result, value) {
  return usesHouseholdOffset(result) && value > 0 ? 'num-pos' : ''
}

function offsetSavedSubtext(result) {
  if (!result) return ''
  if (!usesHouseholdOffset(result)) return 'ETF strategy does not use offset cash'
  if ((result.offsetTrackedPropertyCount ?? 0) === 0) return 'no property marked to receive household offset cash'
  if (sumOffsetInterestSaved(result) <= 0) return 'no positive household cash applied yet'
  return 'cumulative to target year'
}

function hasBuyFunding(result) {
  return (result?.requiredRedrawForDeposits ?? 0) > 0 || (result?.purchaseCostsToTarget ?? 0) > 0
}

function buyFundingStatus(result) {
  if (!hasBuyFunding(result)) return '—'
  return result.buyStrategyFeasible ? 'Ready' : 'Short'
}

export function renderStrategyDashboard(results, onSelectCase) {
  const { caseResults, activeCase } = results

  if (!caseResults || caseResults.length === 0) {
    document.getElementById('compare-summary').innerHTML = `
      <div class="stat">
        <div class="stat-label">No cases</div>
        <div class="stat-value" style="font-size:14px;color:var(--text-muted)">Add household inputs and at least one property to generate scenarios.</div>
      </div>
    `
    document.getElementById('cases-table-wrap').innerHTML = ''
    document.getElementById('case-overview').innerHTML = ''
    document.getElementById('purchase-readiness').innerHTML = ''
    document.getElementById('property-actions-wrap').innerHTML = ''
    document.querySelector('#case-timeline-table tbody').innerHTML = ''
    const timelineSelect = document.getElementById('timelineCaseSelect')
    if (timelineSelect) timelineSelect.innerHTML = ''
    destroyChart('case-path')
    return
  }

  const timelineSelect = document.getElementById('timelineCaseSelect')
  if (timelineSelect) {
    timelineSelect.innerHTML = caseResults.map(result => `
      <option value="${result.caseId}" ${result.caseId === activeCase?.caseId ? 'selected' : ''}>
        ${escapeHtml(result.caseName)}
      </option>
    `).join('')
  }

  const onTimeCount = caseResults.filter(result => result.canBuyOnTime).length
  const lowestLoan = caseResults.reduce((best, result) => !best || result.pporLoanRequired < best.pporLoanRequired ? result : best, null)
  const bestNetWorth = caseResults.reduce((best, result) => !best || result.netWorth5yPostPurchase > best.netWorth5yPostPurchase ? result : best, null)

  document.getElementById('compare-summary').innerHTML = `
    <div class="stat">
      <div class="stat-label">Strategy cases</div>
      <div class="stat-value">${caseResults.length}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Buy-on-time cases</div>
      <div class="stat-value ${onTimeCount > 0 ? 'pos' : 'neg'}">${onTimeCount}/${caseResults.length}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Lowest PPOR loan</div>
      <div class="stat-value accent">${$s(lowestLoan?.pporLoanRequired ?? 0)}</div>
      <div class="stat-sub">${escapeHtml(lowestLoan?.caseName ?? '')}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Best 5y post-purchase net worth</div>
      <div class="stat-value ${bestNetWorth?.netWorth5yPostPurchase >= 0 ? 'pos' : 'neg'}">${$s(bestNetWorth?.netWorth5yPostPurchase ?? 0)}</div>
      <div class="stat-sub">${escapeHtml(bestNetWorth?.caseName ?? '')}</div>
    </div>
  `

  document.getElementById('cases-table-wrap').innerHTML = `
    <table>
      <thead>
        <tr>
          <th style="text-align:left">Case</th>
          <th>Buy on time</th>
          <th>Buy-IP funding</th>
          <th>Liquid funds</th>
          <th>Remaining debt</th>
          <th>PPOR loan</th>
          <th>Y+1 surplus</th>
          <th>Offset saved</th>
          <th>Tax to date</th>
          <th>CGT to date</th>
          <th>Net worth @ purchase</th>
          <th>Net worth +5y</th>
        </tr>
      </thead>
      <tbody>
        ${caseResults.map(result => `
          <tr class="case-row${result.caseId === activeCase?.caseId ? ' active-row' : ''}" data-case-id="${result.caseId}">
            <td style="text-align:left;color:var(--text)">
              <strong>${escapeHtml(result.caseName)}</strong>
              <div class="row-note">${escapeHtml(result.note)}</div>
            </td>
            <td class="${result.canBuyOnTime ? 'num-pos' : 'num-neg'}">${result.canBuyOnTime ? 'Yes' : 'No'}</td>
            <td class="${!hasBuyFunding(result) ? '' : (result.buyStrategyFeasible ? 'num-pos' : 'num-neg')}">${buyFundingStatus(result)}</td>
            <td>${$(result.liquidFundsAtPurchase)}</td>
            <td>${$(result.remainingDebtAtPurchase ?? 0)}</td>
            <td>${$(result.pporLoanRequired)}</td>
            <td class="${result.year1SurplusAfterPpor >= 0 ? 'num-pos' : 'num-neg'}">${fmt(result.year1SurplusAfterPpor, { sign: true })}</td>
            <td class="${offsetSavedClass(result, sumOffsetInterestSaved(result))}">${formatOffsetSaved(result, sumOffsetInterestSaved(result))}</td>
            <td>${$(result.totalTaxToPurchaseDate)}</td>
            <td>${$(result.totalCgtToPurchaseDate)}</td>
            <td>${$(result.netWorthAtPurchase)}</td>
            <td class="${result.netWorth5yPostPurchase >= 0 ? 'num-pos' : 'num-neg'}">${$(result.netWorth5yPostPurchase)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `

  document.querySelectorAll('.case-row').forEach(row => {
    row.addEventListener('click', () => onSelectCase(row.dataset.caseId))
  })

  renderActiveCase(activeCase)
}

function renderActiveCase(activeCase) {
  if (!activeCase) return

  document.getElementById('active-case-name').textContent = activeCase.caseName
  document.getElementById('active-case-note').textContent = activeCase.note

  document.getElementById('case-overview').innerHTML = `
    <div class="stat">
      <div class="stat-label">Target year</div>
      <div class="stat-value accent">${activeCase.targetYear}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Starting liquid capital</div>
      <div class="stat-value">${$s(activeCase.startingLiquidCapital ?? 0)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Liquid funds at purchase</div>
      <div class="stat-value ${activeCase.liquidFundsAtPurchase >= activeCase.requiredUpfront ? 'pos' : 'neg'}">${$s(activeCase.liquidFundsAtPurchase)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Required upfront</div>
      <div class="stat-value">${$s(activeCase.requiredUpfront)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Offset interest saved</div>
      <div class="stat-value ${usesHouseholdOffset(activeCase) && sumOffsetInterestSaved(activeCase) > 0 ? 'pos' : ''}">${usesHouseholdOffset(activeCase) ? $s(sumOffsetInterestSaved(activeCase)) : '—'}</div>
      <div class="stat-sub">${escapeHtml(offsetSavedSubtext(activeCase))}</div>
    </div>
    <div class="stat">
      <div class="stat-label">IRR-like household return</div>
      <div class="stat-value">${fmtPct(activeCase.irrLikeReturn)}</div>
      <div class="stat-sub">strategy cash flow stream to purchase date</div>
    </div>
    <div class="stat">
      <div class="stat-label">Buy-IP funding</div>
      <div class="stat-value ${!hasBuyFunding(activeCase) ? '' : (activeCase.buyStrategyFeasible ? 'pos' : 'neg')}">${buyFundingStatus(activeCase)}</div>
      <div class="stat-sub">${hasBuyFunding(activeCase) ? 'deposit via redraw, costs via liquid capital' : 'no optional IP purchase in this case'}</div>
    </div>
  `

  document.getElementById('purchase-readiness').innerHTML = `
    <div class="stat">
      <div class="stat-label">Sydney PPOR target price</div>
      <div class="stat-value">${$(activeCase.targetPporPrice)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Required deposit</div>
      <div class="stat-value">${$(activeCase.requiredDeposit)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Buy-IP redraw capacity</div>
      <div class="stat-value ${activeCase.redrawShortfallAtPurchases > 0 ? 'neg' : 'accent'}">${$(activeCase.availableRedrawCapacityAtPurchases ?? 0)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Buy-IP redraw shortfall</div>
      <div class="stat-value ${activeCase.redrawShortfallAtPurchases > 0 ? 'neg' : 'pos'}">${$(activeCase.redrawShortfallAtPurchases ?? 0)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Buy-IP purchase costs</div>
      <div class="stat-value">${$(activeCase.purchaseCostsToTarget ?? 0)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Buy-IP cost shortfall</div>
      <div class="stat-value ${activeCase.liquidCapitalShortfallAtPurchases > 0 ? 'neg' : 'pos'}">${$(activeCase.liquidCapitalShortfallAtPurchases ?? 0)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Estimated PPOR loan</div>
      <div class="stat-value ${activeCase.canBuyOnTime ? 'accent' : 'neg'}">${$(activeCase.pporLoanRequired)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Annual PPOR repayment</div>
      <div class="stat-value neg">${$s(-activeCase.annualPporPayment)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Year 1 surplus after PPOR</div>
      <div class="stat-value ${activeCase.year1SurplusAfterPpor >= 0 ? 'pos' : 'neg'}">${$s(activeCase.year1SurplusAfterPpor)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Stress: 10% higher house price</div>
      <div class="stat-value">${$(activeCase.stressPporLoanIfPriceUp)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Stress: rates +1%</div>
      <div class="stat-value ${activeCase.year1SurplusAfterPporStress >= 0 ? 'pos' : 'neg'}">${$s(activeCase.year1SurplusAfterPporStress)}</div>
      <div class="stat-sub">year 1 surplus after higher PPOR rates</div>
    </div>
    <div class="stat">
      <div class="stat-label">Buffer remaining</div>
      <div class="stat-value ${activeCase.bufferRemaining >= 0 ? 'pos' : 'neg'}">${$s(activeCase.bufferRemaining)}</div>
    </div>
  `

  document.getElementById('property-actions-wrap').innerHTML = `
    <table>
      <thead>
        <tr>
          <th style="text-align:left">Property</th>
          <th>Owner</th>
          <th>Action</th>
          <th>Value @ target</th>
          <th>Equity @ target</th>
          <th>Remaining debt @ target</th>
          <th>Land tax @ target</th>
          <th>Headroom to next bracket</th>
          <th>Funding source</th>
          <th>Redraw req.</th>
          <th>Redraw shortfall</th>
          <th>Cost shortfall</th>
          <th>Cumul. cash flow</th>
          <th>Offset saved</th>
          <th>Tax benefit</th>
          <th>Sale tax</th>
        </tr>
      </thead>
      <tbody>
        ${activeCase.propertySnapshots.map(snapshot => `
          <tr>
            <td style="text-align:left;color:var(--text)">
              ${escapeHtml(snapshot.name)}
              <div class="row-note">${snapshot.mode === 'owning' ? 'Existing IP' : 'Optional future IP'}</div>
            </td>
            <td>${escapeHtml(snapshot.owner)}</td>
            <td>${escapeHtml(snapshot.action)}</td>
            <td>${$(snapshot.valueAtPurchase)}</td>
            <td>${$(snapshot.equityAtPurchase)}</td>
            <td>${$(snapshot.remainingDebtAtPurchase)}</td>
            <td>${$(snapshot.landTaxAtPurchase)}</td>
            <td>${formatHeadroom(snapshot.landTaxPositionAtPurchase?.headroomToNextThreshold)}</td>
            <td>${escapeHtml(snapshot.fundingSourcePropertyName || '—')}</td>
            <td>${$(snapshot.requiredRedraw ?? 0)}</td>
            <td class="${(snapshot.redrawShortfall ?? 0) > 0 ? 'num-neg' : ''}">${$(snapshot.redrawShortfall ?? 0)}</td>
            <td class="${(snapshot.liquidCapitalShortfall ?? 0) > 0 ? 'num-neg' : ''}">${$(snapshot.liquidCapitalShortfall ?? 0)}</td>
            <td class="${snapshot.cumulativeCashflow >= 0 ? 'num-pos' : 'num-neg'}">${fmt(snapshot.cumulativeCashflow, { sign: true })}</td>
            <td class="${offsetSavedClass(activeCase, snapshot.offsetInterestSaved)}">${formatOffsetSaved(activeCase, snapshot.offsetInterestSaved)}</td>
            <td class="${snapshot.cumulativeTaxBenefit >= 0 ? 'num-pos' : 'num-neg'}">${fmt(snapshot.cumulativeTaxBenefit, { sign: true })}</td>
            <td>${$(snapshot.saleTax)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `

  document.querySelector('#case-timeline-table tbody').innerHTML = activeCase.annualRows.map(row => `
    <tr>
      <td>${row.year}</td>
      <td>${$(row.householdAfterTaxIncome)}</td>
      <td>${$(row.livingExpenses)}</td>
      <td class="${row.propertyCashflow >= 0 ? 'num-pos' : 'num-neg'}">${fmt(row.propertyCashflow, { sign: true })}</td>
      <td class="${offsetSavedClass(activeCase, row.offsetInterestSaved)}">${formatOffsetSaved(activeCase, row.offsetInterestSaved)}</td>
      <td>${$(row.saleProceeds)}</td>
      <td>${$(row.capitalCalls)}</td>
      <td>${$(row.redrawUsed ?? 0)}</td>
      <td class="${(row.redrawShortfall ?? 0) > 0 || (row.liquidCapitalShortfall ?? 0) > 0 ? 'num-neg' : ''}">${$(Math.max(row.redrawShortfall ?? 0, row.liquidCapitalShortfall ?? 0))}</td>
      <td class="${row.netBeforeStrategy >= 0 ? 'num-pos' : 'num-neg'}">${fmt(row.netBeforeStrategy, { sign: true })}</td>
      <td>${$(row.liquidCash)}</td>
      <td>${$(row.etfBalance)}</td>
    </tr>
  `).join('')

  const ctx = document.getElementById('chart-case-path')
  destroyChart('case-path')
  charts['case-path'] = new Chart(ctx, {
    type: 'line',
    data: {
      labels: activeCase.annualRows.map(row => String(row.year)),
      datasets: [
        {
          label: 'Liquid cash',
          data: activeCase.annualRows.map(row => row.liquidCash),
          borderColor: cc.accent,
          backgroundColor: 'rgba(201,169,97,0.12)',
          fill: true,
          tension: 0.25,
          borderWidth: 2,
          pointRadius: 2.5
        },
        {
          label: 'ETF balance',
          data: activeCase.annualRows.map(row => row.etfBalance),
          borderColor: cc.pos,
          backgroundColor: 'transparent',
          fill: false,
          tension: 0.25,
          borderWidth: 2,
          pointRadius: 2.5
        },
        {
          label: 'Annual surplus before strategy',
          data: activeCase.annualRows.map(row => row.netBeforeStrategy),
          borderColor: '#7a9fc4',
          backgroundColor: 'transparent',
          fill: false,
          tension: 0.25,
          borderDash: [5, 4],
          borderWidth: 2,
          pointRadius: 2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: cc.muted,
            font: { family: 'Geist', size: 11 },
            padding: 14,
            usePointStyle: true
          },
          position: 'bottom'
        }
      },
      scales: {
        x: baseScaleX(),
        y: baseScaleY(value => '$' + fmt(value))
      }
    }
  })
}

function sumOffsetInterestSaved(result) {
  return result.annualRows
    .filter(row => row.year <= result.targetYear)
    .reduce((total, row) => total + (row.offsetInterestSaved ?? 0), 0)
}

function formatHeadroom(value) {
  if (value == null) return '—'
  return '$' + fmt(value)
}
