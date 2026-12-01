import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fmtDate, fmtMonth } from '../src/scripts/helpers.js';

test('las fechas se muestran como DD/MM/YYYY y los meses como MM/YYYY', () => {
  assert.equal(fmtDate('2026-10-07'), '07/10/2026');
  assert.equal(fmtMonth('2026-10'), '10/2026');
  assert.equal(fmtDate(''), '');
  assert.equal(fmtDate(undefined), '');
  assert.equal(fmtDate('sin fecha'), 'sin fecha');
});
