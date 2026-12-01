// Gastos: una categoría mes a mes, separada por concepto (p. ej. qué hay dentro de "Tarjeta de Crédito").
import { FILTERED, METRICS, C, COLORS } from '../state.js';
import { fmt, avg, sortedEntries, esc, mkChart, chartOpts, monthLabel, axX, axY } from '../helpers.js';
import { normConcept } from '../metrics.js';
import { conceptSeries } from '../insights.js';

let SELECTED = null;

export function renderCatDetail() {
  const sel = document.getElementById('catDetailSel');
  if (!sel) return;
  const cats = sortedEntries(METRICS.byCatG).map(([c]) => c);
  const cur = cats.includes(SELECTED) ? SELECTED : cats[0];
  sel.innerHTML = cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  if (cur) sel.value = cur;

  const rows = FILTERED.gastos.filter((r) => r.cat === cur);
  const months = METRICS.gMonths.slice(-18);
  const inRange = rows.filter((r) => months.includes(r.fecha?.slice(0, 7)));
  const series = conceptSeries(inRange, months, normConcept);

  const monthly = METRICS.catMonthG[cur] || {};
  const full = METRICS.fullGMonths;
  const last6 = avg(full.slice(-6).map((m) => monthly[m] || 0));
  const prev6 = full.length >= 12 ? avg(full.slice(-12, -6).map((m) => monthly[m] || 0)) : 0;
  const trend = prev6 ? (last6 / prev6 - 1) * 100 : null;
  document.getElementById('catDetailNote').textContent = cur
    ? `Promedio de los últimos 6 meses completos: ${fmt(last6)}/mes${trend === null ? '' : ` (${trend >= 0 ? '+' : ''}${trend.toFixed(0)}% contra los 6 anteriores, en pesos nominales)`}. Representa ${METRICS.tG ? ((METRICS.byCatG[cur] || 0) / METRICS.tG * 100).toFixed(1) : 0}% de tus gastos.`
    : '';

  mkChart('chartCatDetail', {
    type: 'bar',
    data: {
      labels: months.map(monthLabel),
      datasets: series.map((s, k) => ({ label: s.label.slice(0, 34), data: s.data, backgroundColor: s.label.startsWith('Otros (') ? C.inkFaint : COLORS[k % COLORS.length] })),
    },
    options: chartOpts({ legend: true, x: { ...axX, stacked: true }, y: { ...axY(), stacked: true } }),
  });
}

export function initCatDetailListeners() {
  document.getElementById('catDetailSel')?.addEventListener('change', (e) => {
    SELECTED = e.target.value;
    renderCatDetail();
  });
}
