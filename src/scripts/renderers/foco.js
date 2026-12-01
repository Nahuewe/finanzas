// Resumen: foto del último mes completo y evolución de la plata propia.
import { FILTERED, METRICS, C } from '../state.js';
import { fmt, avg, mkChart, chartOpts, monthLabel } from '../helpers.js';
import { matcher } from '../config.js';
import { ownMoney } from '../insights.js';

const MES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const mesLargo = (ym) => `${MES[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`;

/** KPIs del último mes completo, cada uno contra el promedio de los 6 meses anteriores. */
export function renderFocus() {
  const el = document.getElementById('kpiFoco');
  const title = document.getElementById('focoTitle');
  if (!el || !title) return;
  const { fullMonths, monG, monI, catMonthG, partialMonth } = METRICS;
  const cur = fullMonths.at(-1);
  if (!cur) { el.innerHTML = ''; title.textContent = ''; return; }

  const prev = fullMonths.slice(-7, -1);
  const own = ownMoney(FILTERED.gastos, FILTERED.ingresos, matcher('reintegros'));
  const of = (m, k) => own[m]?.[k] || 0;
  const base = (fn) => (prev.length ? avg(prev.map(fn)) : null);
  const vs = (now, ref, goodWhenLower) => {
    if (!ref) return { text: 'sin historial', cls: 'blue' };
    const p = (now / ref - 1) * 100;
    return { text: `${p >= 0 ? '▲' : '▼'} ${Math.abs(p).toFixed(0)}% vs prom. ${prev.length}m`, cls: (p <= 0) === goodWhenLower ? 'green' : 'red' };
  };

  const gasto = monG[cur] || 0, ingreso = monI[cur] || 0;
  const gv = vs(gasto, base((m) => monG[m] || 0), true);
  const iv = vs(of(cur, 'ingreso'), base((m) => of(m, 'ingreso')), false);
  const ownNet = of(cur, 'ingreso') - of(cur, 'gasto');
  const ownRate = of(cur, 'ingreso') > 0 ? Math.round(ownNet / of(cur, 'ingreso') * 100) : null;

  // categoría que más se alejó (para arriba) de su promedio
  const jump = Object.entries(catMonthG)
    .map(([c, m]) => ({ c, d: (m[cur] || 0) - (base((x) => m[x] || 0) || 0) }))
    .sort((a, b) => b.d - a.d)[0];

  const days = new Date(+cur.slice(0, 4), +cur.slice(5), 0).getDate();

  title.textContent = `🔎 Último mes completo: ${mesLargo(cur)}${partialMonth ? ` (${mesLargo(partialMonth)} está en curso y no se compara)` : ''}`;
  el.innerHTML = `
    <div class="kpi ${gv.cls}"><div class="label">Gasto del mes</div><div class="value">${fmt(gasto)}</div><div class="sub">${gv.text}</div></div>
    <div class="kpi ${iv.cls}"><div class="label">Ingreso propio</div><div class="value">${fmt(of(cur, 'ingreso'))}</div><div class="sub">${iv.text}</div></div>
    <div class="kpi ${ingreso - gasto >= 0 ? 'green' : 'red'}"><div class="label">Neto de caja</div><div class="value">${ingreso - gasto >= 0 ? '+' : ''}${fmt(ingreso - gasto)}</div><div class="sub">todo lo que entró y salió</div></div>
    <div class="kpi ${ownRate !== null && ownRate >= 0 ? 'green' : 'red'}"><div class="label">Ahorro propio</div><div class="value">${ownRate === null ? '—' : ownRate + '%'}</div><div class="sub">sin préstamos ni reintegros</div></div>
    <div class="kpi purple"><div class="label">Gasto por día</div><div class="value">${fmt(gasto / days)}</div><div class="sub">${days} días</div></div>
    <div class="kpi orange"><div class="label">Mayor suba</div><div class="value">${jump && jump.d > 0 ? '+' + fmt(jump.d) : '—'}</div><div class="sub" data-cat></div></div>`;
  el.querySelector('[data-cat]').textContent = jump && jump.d > 0 ? `${jump.c} vs su promedio` : 'ninguna categoría subió';
}

export function renderOwnMoney() {
  const own = ownMoney(FILTERED.gastos, FILTERED.ingresos, matcher('reintegros'));
  const months = METRICS.fullMonths.filter((m) => own[m]);
  const note = document.getElementById('ownNote');
  const sumK = (k) => months.reduce((s, m) => s + own[m][k], 0);
  const ing = sumK('ingreso'), gas = sumK('gasto');
  if (note) {
    note.textContent = months.length
      ? `Ingreso propio: sueldo y otros ingresos tuyos. Gasto propio: tus gastos sin préstamos otorgados y descontando ${fmt(sumK('reintegros'))} que te reintegraron. En ${months.length} meses completos ahorraste ${ing ? Math.round((ing - gas) / ing * 100) : 0}% de tu ingreso propio.`
      : 'Sin meses completos en el período.';
  }
  mkChart('chartOwn', {
    type: 'line',
    data: {
      labels: months.map(monthLabel),
      datasets: [
        { label: 'Ingreso propio', data: months.map((m) => own[m].ingreso), borderColor: C.green, backgroundColor: C.green, borderWidth: 2, pointRadius: 2, tension: 0.25 },
        { label: 'Gasto propio', data: months.map((m) => own[m].gasto), borderColor: C.red, backgroundColor: C.red, borderWidth: 2, pointRadius: 2, tension: 0.25 },
      ],
    },
    options: chartOpts({ legend: true }),
  });
}
