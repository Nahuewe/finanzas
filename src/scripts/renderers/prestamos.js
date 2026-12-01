// Préstamos otorgados y lo que te devolvieron, por persona. Usa todo el archivo (incluidas las cuentas de
// reserva y sin filtros de fecha): un préstamo de hace un año sigue pendiente aunque filtres este mes.
import { RAW } from '../state.js';
import { fmtFull, esc, fmtDate } from '../helpers.js';
import { loanLedger } from '../insights.js';

const money = (n, cur) => (cur === 'USD' ? `USD ${Math.round(n).toLocaleString('es-AR')}` : fmtFull(n));
const TIPOS = { prestado: 'Prestaste', devuelto: 'Te devolvieron', interes: 'Interés' };

export function renderLoans() {
  const el = document.getElementById('loanList');
  const note = document.getElementById('loanNote');
  if (!el || !note) return;
  const book = loanLedger(RAW.gastos, RAW.ingresos);
  if (!book.length) {
    note.textContent = '';
    el.innerHTML = '<div class="empty-state">No hay movimientos con la palabra «préstamo» en la categoría o el comentario.</div>';
    return;
  }
  const pending = (cur) => book.filter((e) => e.estado === 'pendiente' && e.currency === cur).reduce((s, e) => s + e.saldo, 0);
  const parts = ['ARS', 'USD'].filter((c) => pending(c) > 0).map((c) => money(pending(c), c));
  note.textContent = `${parts.length ? `Te deben ${parts.join(' y ')}.` : 'No hay saldos pendientes.'} Se calcula sobre todo el archivo, a partir de los comentarios «Préstamo a / para …».`;

  el.innerHTML = book.map((e) => {
    const pct = e.prestado ? Math.min(100, e.devuelto / e.prestado * 100) : 100;
    const estado = e.estado === 'pendiente'
      ? `<span style="color:rgb(var(--c-gold))">Falta ${money(e.saldo, e.currency)}</span>`
      : e.estado === 'saldado'
        ? '<span style="color:var(--green)">✓ Saldado</span>'
        : `<span style="color:var(--color-ink-dim)">Te devolvieron ${money(-e.saldo, e.currency)} más de lo registrado</span>`;
    return `
      <div class="meta-card">
        <div class="meta-head"><div class="meta-name">${esc(e.person)}${e.currency === 'USD' ? ' (USD)' : ''}</div></div>
        <div class="meta-amounts">Prestaste <strong>${money(e.prestado, e.currency)}</strong> · devuelto ${money(e.devuelto, e.currency)}${e.interes ? ` · intereses ${money(e.interes, e.currency)}` : ''}${(e.otrosIntereses || []).map((x) => ` + ${money(x.monto, x.currency)} de interés`).join('')}</div>
        <div class="bud-track meta-track"><div class="bud-fill" style="width:${pct.toFixed(1)}%;background:rgb(var(--c-${e.estado === 'pendiente' ? 'gold' : 'pos'}))"></div></div>
        <div class="bud-note" style="margin:8px 0 4px">${estado}${e.estado === 'de-mas' ? ' (probablemente falta cargar algún préstamo anterior).' : ''}</div>
        <details>
          <summary class="bud-note" style="cursor:pointer;margin:0">${e.moves.length} movimiento(s)</summary>
          <div class="receipt-list">${e.moves.map((m) => `<div class="receipt-row"><span class="receipt-date" style="width:auto">${esc(fmtDate(m.fecha))}</span><span class="receipt-name">${TIPOS[m.tipo]}</span><span class="receipt-amt" style="color:${m.tipo === 'prestado' ? 'var(--red)' : 'var(--green)'}">${money(m.monto, m.currency || e.currency)}</span></div>`).join('')}</div>
        </details>
      </div>`;
  }).join('');
}
