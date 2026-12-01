import { METRICS, C } from '../state.js';
import { fmt, fmtFull, mkChart, axX, axY, monthLabel, fmtMonth } from '../helpers.js';
import { renderLoans } from './prestamos.js';

export function renderFlujo() {
  const { months, monG, monI, tG, tI } = METRICS;
  const netos = months.map((m) => (monI[m] || 0) - (monG[m] || 0));
  // los KPIs de mejor/peor/positivos ignoran el mes incompleto
  const full = METRICS.fullMonths;
  const fullNet = full.map((m) => (monI[m] || 0) - (monG[m] || 0));
  const positivos = fullNet.filter((v) => v >= 0).length;
  const negativos = fullNet.filter((v) => v < 0).length;
  const best  = full.length ? Math.max(...fullNet) : 0;
  const worst = full.length ? Math.min(...fullNet) : 0;
  const bestM  = full[fullNet.indexOf(best)];
  const worstM = full[fullNet.indexOf(worst)];

  document.getElementById('kpiFlujo').innerHTML = `
    <div class="kpi green"><div class="label">Meses Positivos</div><div class="value">${positivos}</div><div class="sub">de ${full.length} completos</div></div>
    <div class="kpi red"><div class="label">Meses Negativos</div><div class="value">${negativos}</div><div class="sub">de ${full.length} completos</div></div>
    <div class="kpi green"><div class="label">Mejor Mes</div><div class="value">${fmt(best)}</div><div class="sub">${bestM ? fmtMonth(bestM) : '—'}</div></div>
    <div class="kpi red"><div class="label">Peor Mes</div><div class="value">${fmt(worst)}</div><div class="sub">${worstM ? fmtMonth(worstM) : '—'}</div></div>
    <div class="kpi blue"><div class="label">Prom. Ingreso</div><div class="value">${fmt(months.length ? tI / months.length : 0)}</div><div class="sub">/mes</div></div>
    <div class="kpi yellow"><div class="label">Prom. Gasto</div><div class="value">${fmt(months.length ? tG / months.length : 0)}</div><div class="sub">/mes</div></div>`;

  renderLoans();

  mkChart('chartFlujo', {
    type: 'bar',
    data: {
      labels: months.map(monthLabel),
      datasets: [{
        data: netos,
        backgroundColor: netos.map((v) => v >= 0 ? C.greenSoftBg + '.5)' : C.redSoftBg + '.5)'),
        borderColor: netos.map((v) => v >= 0 ? C.green : C.red),
        borderWidth: 1.5,
        borderRadius: 2
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (ctx) => (ctx.raw >= 0 ? '+' : '') + fmtFull(ctx.raw) } }
      },
      scales: { x: axX, y: axY((v) => (v >= 0 ? '+' : '') + fmt(v)) }
    }
  });

  const maxAbsNeto = Math.max(...netos.map(Math.abs), 1);
  let html = `<thead><tr><th>Mes</th><th class="r">Ingresos</th><th class="r">Gastos</th><th class="r">Neto</th><th></th></tr></thead><tbody>`;
  months.forEach((m) => {
    const ng = monG[m] || 0, ni = monI[m] || 0, neto = ni - ng;
    const cls = neto >= 0 ? 'pos' : 'neg';
    const barW = Math.min(Math.abs(neto) / maxAbsNeto * 80, 80);
    const bar = `<div style="display:inline-block;width:${barW}px;height:6px;background:${neto >= 0 ? C.green : C.red};border-radius:2px;vertical-align:middle"></div>`;
    html += `<tr><td class="muted">${fmtMonth(m)}</td><td class="r pos">${fmtFull(ni)}</td><td class="r neg">${fmtFull(ng)}</td><td class="r ${cls}">${neto >= 0 ? '+' : ''}${fmtFull(neto)}</td><td>${bar}</td></tr>`;
  });
  html += '</tbody>';
  document.getElementById('tblFlujo').innerHTML = html;
}
