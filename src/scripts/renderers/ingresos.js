import { FILTERED, METRICS, C, COLORS } from '../state.js';
import { fmt, fmtFull, esc, sortedEntries, mkChart, chartOpts, monthLabel, axX, axY, fmtMonth } from '../helpers.js';
import { matcher } from '../config.js';
import { ownMoney } from '../insights.js';

export function renderIngresos() {
  const i = FILTERED.ingresos;
  const { tI, monI, iMonths: months, byCatI } = METRICS;
  const bycat = sortedEntries(byCatI);
  const isSalary = (r) => /salario|sueldo/i.test(r.cat);
  // el sueldo puede entrar en varios pagos: se suma el mes completo más reciente que tenga sueldo
  const salMonth = [...METRICS.fullMonths].reverse().find((m) => i.some((r) => isSalary(r) && r.fecha.startsWith(m)));
  const salRows = salMonth ? i.filter((r) => isSalary(r) && r.fecha.startsWith(salMonth)) : [];
  const lastSal = salRows.reduce((s, r) => s + r.monto, 0);

  const own = ownMoney(FILTERED.gastos, i, matcher('reintegros'));
  const tot = (k) => Object.values(own).reduce((s, v) => s + v[k], 0);
  const ownIncome = tot('ingreso'), refunds = tot('reintegros'), loansBack = tot('cobrado');
  const fullWithIncome = METRICS.fullMonths.filter((m) => own[m]);
  const ownAvg = fullWithIncome.length ? fullWithIncome.reduce((s, m) => s + own[m].ingreso, 0) / fullWithIncome.length : 0;
  const share = (v) => (tI ? Math.round(v / tI * 100) : 0) + '% del total';

  document.getElementById('kpiIngresos').innerHTML = `
    <div class="kpi green"><div class="label">Total ingresos</div><div class="value">${fmt(tI)}</div><div class="sub">${i.length} tx</div></div>
    <div class="kpi blue"><div class="label">Ingreso propio</div><div class="value">${fmt(ownIncome)}</div><div class="sub">${share(ownIncome)}</div></div>
    <div class="kpi orange"><div class="label">Reintegros</div><div class="value">${fmt(refunds)}</div><div class="sub">${share(refunds)}</div></div>
    <div class="kpi purple"><div class="label">Préstamos cobrados</div><div class="value">${fmt(loansBack)}</div><div class="sub">${share(loansBack)}</div></div>
    <div class="kpi yellow"><div class="label">Propio por mes</div><div class="value">${fmt(ownAvg)}</div><div class="sub">promedio, meses completos</div></div>
    <div class="kpi green"><div class="label">Sueldo</div><div class="value">${fmt(lastSal)}</div><div class="sub">${salMonth ? `${fmtMonth(salMonth)} · ${salRows.length} pago(s)` : 'sin datos'}</div></div>`;

  const topCats = bycat.slice(0, 5).map(([c]) => c);
  const amountIn = (m, test) => i.reduce((s, r) => (r.fecha.startsWith(m) && test(r) ? s + r.monto : s), 0);
  const datasets = topCats.map((c, k) => ({ label: c, backgroundColor: COLORS[k % COLORS.length], data: months.map((m) => amountIn(m, (r) => r.cat === c)) }));
  if (bycat.length > topCats.length) datasets.push({ label: 'Otras', backgroundColor: C.inkFaint, data: months.map((m) => amountIn(m, (r) => !topCats.includes(r.cat))) });

  mkChart('chartIngMensual', {
    type: 'bar',
    data: { labels: months.map(monthLabel), datasets },
    options: chartOpts({ legend: true, x: { ...axX, stacked: true }, y: { ...axY(), stacked: true } }),
  });

  const barEl = document.getElementById('ingBarras');
  barEl.innerHTML = '';
  const maxV = bycat[0]?.[1] || 1;
  bycat.forEach(([cat, v], ci) => {
    const pct = (v / tI * 100).toFixed(1);
    const fill = (v / maxV * 100).toFixed(0);
    barEl.insertAdjacentHTML('beforeend', `
      <div class="bar-row">
        <div class="name">${esc(cat)}</div>
        <div class="track"><div class="fill" style="width:${fill}%;background:${COLORS[ci % COLORS.length]}">${fmt(v)}</div></div>
        <div class="pct">${pct}%</div>
      </div>`);
  });

  const cats = [...new Set(i.map((r) => r.cat))].sort();
  let html = `<thead><tr><th>Categoría</th><th>Top comentario</th><th class="r">Total</th><th class="r">Veces</th></tr></thead><tbody>`;
  cats.forEach((cat) => {
    const sub = i.filter((r) => r.cat === cat);
    const subDetail = {};
    sub.forEach((r) => { const k = r.comentario || '—'; if (!subDetail[k]) subDetail[k] = 0; subDetail[k] += r.monto; });
    const top1 = Object.entries(subDetail).sort((a, b) => b[1] - a[1])[0];
    const catT = sub.reduce((a, r) => a + r.monto, 0);
    html += `<tr><td><strong>${esc(cat)}</strong></td><td class="muted">${esc(String(top1?.[0] || '').slice(0, 30))}</td><td class="r pos">${fmtFull(catT)}</td><td class="r muted">${sub.length}x</td></tr>`;
  });
  html += '</tbody>';
  document.getElementById('tblIngDetalle').innerHTML = html;
}
