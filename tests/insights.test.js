import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLoan, isInterest, isPartialMonth, loanPerson, loanLedger, ownMoney, conceptSeries } from '../src/scripts/insights.js';

const r = (fecha, cat, monto, comentario, extra = {}) => ({ fecha, cat, monto, comentario, cuenta: 'Banco', ...extra });

test('isPartialMonth: solo el mes donde terminan los datos, si le faltan más de 2 días', () => {
  assert.equal(isPartialMonth('2026-12', '2026-12-01'), true);
  assert.equal(isPartialMonth('2026-11', '2026-12-01'), false);
  assert.equal(isPartialMonth('2026-11', '2026-11-29'), false);
});

test('loanPerson saca el nombre del comentario', () => {
  assert.equal(loanPerson(r('', '', 0, 'Préstamo a la tía')), 'Tía');
  assert.equal(loanPerson(r('', '', 0, 'Devolucion del capital del préstamo para Ariel')), 'Ariel');
  assert.equal(loanPerson(r('', '', 0, 'algo suelto')), 'Sin identificar');
});

test('loanLedger: saldo por persona, USD en dólares e intereses aparte', () => {
  const usd = (n) => ({ monedaCuenta: 'USD', usd: n });
  const book = loanLedger(
    [r('2024-01-01', 'Prestamo', 3000, 'Préstamo para Ariel'), r('2024-02-01', 'Prestamo', 2800000, 'Préstamo a la Mari', usd(2800))],
    [r('2024-03-01', 'Devolución', 1000, 'Devolución parcial del préstamo a Ariel'),
      r('2024-04-01', 'Devolución', 150000, 'Devolución por los intereses del préstamo de Ariel', usd(150)),
      r('2025-02-01', 'Devolución', 2950000, 'Devolución por el préstamo a la Mari', usd(2800))],
  );
  assert.equal(book.length, 2, 'el interés en USD se une a la tarjeta de Ariel');
  const ariel = book.find((e) => e.person === 'Ariel');
  assert.equal(ariel.saldo, 2000);
  assert.equal(ariel.estado, 'pendiente');
  assert.deepEqual(ariel.otrosIntereses, [{ currency: 'USD', monto: 150 }]);
  const mari = book.find((e) => e.person === 'Mari');
  assert.equal(mari.estado, 'saldado', 'en USD está saldado aunque en pesos difiera');
});

test('ownMoney separa préstamos y reintegros de la plata propia', () => {
  const m = ownMoney(
    [r('2026-01-05', 'Comida', 100, ''), r('2026-01-06', 'Prestamo', 500, 'Préstamo a la tía')],
    [r('2026-01-10', 'Salario', 1000, 'Sueldo'), r('2026-01-11', 'Devolución', 30, 'Mamá'), r('2026-01-12', 'Devolución', 200, 'Parte del préstamo a la tía')],
    (cat) => /devoluc/i.test(cat),
  )['2026-01'];
  assert.deepEqual(m, { gasto: 70, ingreso: 1000, reintegros: 30, prestado: 500, cobrado: 200 });
});

test('conceptSeries agrupa el resto en Otros sin perder montos', () => {
  const rows = ['a', 'b', 'c'].map((c, k) => r('2026-01-01', 'X', (3 - k) * 10, c));
  const s = conceptSeries(rows, ['2026-01'], (t) => t, 2);
  assert.deepEqual(s.map((x) => [x.label, x.data[0]]), [['a', 30], ['b', 20], ['Otros (1)', 10]]);
});

test('isLoan e isInterest miran categoría y comentario, con o sin tilde', () => {
  assert.equal(isLoan(r('', 'Prestamo', 1, '')), true);
  assert.equal(isLoan(r('', 'Otros', 1, 'Préstamo para Iovane')), true);
  assert.equal(isLoan(r('', 'Casa', 1, 'Alquiler')), false);
  assert.equal(isInterest(r('', 'Devolución', 1, 'Intereses del préstamo de Ariel')), true);
  assert.equal(isInterest(r('', 'Interés', 1, 'Plazo fijo')), false, 'un interés que no es de un préstamo no cuenta');
});
