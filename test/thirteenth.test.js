import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateThirteenth, thirteenthTaxes } from '../src/js/core/thirteenth.js';
import { InputError } from '../src/js/core/errors.js';
import { getYearData } from '../src/js/data/index.js';

const data = getYearData(2026);

test('13º integral de R$ 4.000,00', () => {
  const result = calculateThirteenth({ salary: 400000 }, data);
  assert.equal(result.gross, 400000);
  assert.equal(result.firstInstallment, 200000);
  assert.equal(result.inss.total, 36860);
  assert.equal(result.irrf.tax, 0);
  assert.equal(result.secondInstallment, 163140);
  assert.equal(result.totalNet, 363140);
});

test('13º de R$ 8.000,00 com 1 dependente, acima da faixa de redução', () => {
  const result = calculateThirteenth({ salary: 800000, dependents: 1 }, data);
  // INSS 921,5144; base 8.000,00 − 921,51 − 189,59 = 6.888,90 → 1.894,45 − 908,73
  assert.equal(result.inss.total, 92151);
  assert.equal(result.irrf.base, 688890);
  assert.equal(result.irrf.tax, 98572);
  assert.equal(result.secondInstallment, 209277);
});

test('13º proporcional a 7 meses de R$ 3.000,00', () => {
  const result = calculateThirteenth({ salary: 300000, months: 7 }, data);
  assert.equal(result.gross, 175000);
  assert.equal(result.firstInstallment, 87500);
  // 121,575 + 129,00 × 9% = 133,185 → 133,19
  assert.equal(result.inss.total, 13319);
  assert.equal(result.secondInstallment, 74181);
});

test('a redução da Lei 15.270 também vale para o 13º', () => {
  // 13º de 6.000,00: INSS 641,51 → base 5.358,49 → 564,85 − 179,75
  const { irrf } = thirteenthTaxes(600000, 0, data);
  assert.equal(irrf.tableTax, 56485);
  assert.equal(irrf.reduction, 17975);
  assert.equal(irrf.tax, 38510);
});

test('médias entram no 13º e o FGTS de 8% é informado', () => {
  const result = calculateThirteenth({ salary: 300000, averageExtras: 60000 }, data);
  assert.equal(result.gross, 360000);
  assert.equal(result.fgts, 28800);
});

test('meses fora de 1 a 12 são recusados', () => {
  const field = (name) => (error) => error instanceof InputError && error.field === name;
  assert.throws(() => calculateThirteenth({ salary: 300000, months: 0 }, data), field('months'));
  assert.throws(() => calculateThirteenth({ salary: 300000, months: 13 }, data), field('months'));
  assert.throws(() => calculateThirteenth({ salary: 300000, months: 6.5 }, data), field('months'));
});
