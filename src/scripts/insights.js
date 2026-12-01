// Cálculos puros: mes incompleto, préstamos por persona y separación de ingresos propios vs reintegros.

/** true si `ym` es el mes donde terminan los datos y todavía le faltan más de 2 días. */
export function isPartialMonth(ym, dataEnd) {
  if (!ym || !dataEnd || !dataEnd.startsWith(ym)) return false;
  const [y, m] = ym.split('-').map(Number);
  return +dataEnd.slice(8, 10) < new Date(y, m, 0).getDate() - 2;
}

const LOAN_RE = /pr[eé]stamo/i;
const INTEREST_RE = /inter[eé]s/i;
const PERSON_RE = /pr[eé]stamo\s+(?:a|para|de)\s+(?:(?:la|el|mi)\s+)?(\p{L}+)/iu;

export const isLoan = (r) => LOAN_RE.test(`${r.cat} ${r.comentario}`);
export const isInterest = (r) => isLoan(r) && INTEREST_RE.test(r.comentario || '');

export function loanPerson(r) {
  const m = String(r.comentario || '').match(PERSON_RE);
  if (!m) return 'Sin identificar';
  return m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
}

/**
 * Cuenta corriente de préstamos por persona. Las operaciones de cuentas en dólares se llevan en USD
 * (en pesos darían una diferencia falsa por el tipo de cambio). Los intereses van aparte.
 */
export function loanLedger(gastos, ingresos) {
  const book = {};
  const entry = (r) => {
    const person = loanPerson(r);
    const currency = r.monedaCuenta === 'USD' ? 'USD' : 'ARS';
    const key = `${person}|${currency}`;
    return (book[key] = book[key] || { person, currency, prestado: 0, devuelto: 0, interes: 0, moves: [] });
  };
  const amount = (r) => (r.monedaCuenta === 'USD' ? r.usd ?? r.montoCuenta ?? 0 : r.monto);
  gastos.filter(isLoan).forEach((r) => {
    const e = entry(r);
    e.prestado += amount(r);
    e.moves.push({ fecha: r.fecha, tipo: 'prestado', monto: amount(r), comentario: r.comentario });
  });
  ingresos.filter(isLoan).forEach((r) => {
    const e = entry(r);
    const tipo = isInterest(r) ? 'interes' : 'devuelto';
    e[tipo] += amount(r);
    e.moves.push({ fecha: r.fecha, tipo, monto: amount(r), comentario: r.comentario });
  });
  // una cuenta que solo tiene intereses (p. ej. cobrados en USD por un préstamo en pesos) se une a la otra de esa persona
  Object.entries(book).forEach(([key, e]) => {
    if (e.prestado || e.devuelto) return;
    const main = Object.values(book).find((o) => o !== e && o.person === e.person && (o.prestado || o.devuelto));
    if (!main) return;
    main.otrosIntereses = [...(main.otrosIntereses || []), { currency: e.currency, monto: e.interes }];
    main.moves.push(...e.moves.map((m) => ({ ...m, currency: e.currency })));
    delete book[key];
  });
  return Object.values(book).map((e) => {
    const saldo = e.prestado - e.devuelto;
    // diferencias menores al 0,5% son redondeo
    const tol = Math.max(1, e.prestado * 0.005);
    const estado = saldo > tol ? 'pendiente' : saldo < -tol ? 'de-mas' : 'saldado';
    e.moves.sort((a, b) => b.fecha.localeCompare(a.fecha));
    return { ...e, saldo, estado };
  }).sort((a, b) => (b.estado === 'pendiente') - (a.estado === 'pendiente') || b.prestado - a.prestado);
}

/**
 * Separa lo que es plata propia de lo que solo pasa por tus cuentas:
 * - ingreso propio = ingresos sin reintegros ni devoluciones de préstamos (los intereses sí cuentan)
 * - gasto propio   = gastos sin préstamos otorgados, menos los reintegros (te devolvieron esa parte)
 */
export function ownMoney(gastos, ingresos, isRefundCat) {
  const months = {};
  const bucket = (r) => {
    const m = r.fecha?.slice(0, 7);
    return m ? (months[m] = months[m] || { gasto: 0, ingreso: 0, reintegros: 0, prestado: 0, cobrado: 0 }) : null;
  };
  gastos.forEach((r) => {
    const b = bucket(r);
    if (!b) return;
    if (isLoan(r)) b.prestado += r.monto; else b.gasto += r.monto;
  });
  ingresos.forEach((r) => {
    const b = bucket(r);
    if (!b) return;
    if (isLoan(r) && !isInterest(r)) b.cobrado += r.monto;
    else if (!isLoan(r) && isRefundCat(r.cat)) { b.reintegros += r.monto; b.gasto -= r.monto; }
    else b.ingreso += r.monto;
  });
  return months;
}

/** Evolución mensual de una categoría separada por concepto: los `top` más grandes y "Otros". */
export function conceptSeries(rows, months, keyOf, top = 5) {
  const groups = {};
  rows.forEach((r) => {
    const label = String(r.comentario || '').trim() || 'Sin comentario';
    const k = keyOf(r.comentario) || label.toLowerCase();
    const gr = (groups[k] = groups[k] || { label, total: 0, byMonth: {} });
    const m = r.fecha?.slice(0, 7);
    gr.total += r.monto;
    if (m) gr.byMonth[m] = (gr.byMonth[m] || 0) + r.monto;
  });
  const sorted = Object.values(groups).sort((a, b) => b.total - a.total);
  const series = sorted.slice(0, top).map((s) => ({ label: s.label, data: months.map((m) => s.byMonth[m] || 0) }));
  const rest = sorted.slice(top);
  if (rest.length) series.push({ label: `Otros (${rest.length})`, data: months.map((m) => rest.reduce((a, s) => a + (s.byMonth[m] || 0), 0)) });
  return series;
}
