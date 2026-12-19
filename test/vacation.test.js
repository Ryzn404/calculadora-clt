import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateVacation } from '../src/js/core/vacation.js';
import { InputError } from '../src/js/core/errors.js';
import { getYearData } from '../src/js/data/index.js';

const data = getYearData(2026);

test('férias de 30 dias sobre R$ 3.000,00', () => {
  const result = calculateVacation({ salary: 300000 }, data);
  assert.equal(result.vacationPay, 300000);
  assert.equal(result.vacationBonus, 100000);
  assert.equal(result.soldPay, 0);
  // INSS sobre 4.000,00: 121,575 + 115,3656 + 1.097,16 × 12% = 368,5998
  assert.equal(result.inss.total, 36860);
  // simplificado: 4.000,00 − 607,20 = 3.392,80 → 114,76, zerado pela redução
  assert.equal(result.irrf.tableTax, 11476);
  assert.equal(result.irrf.tax, 0);
  assert.equal(result.net, 363140);
});

test('20 dias de férias e 10 vendidos sobre R$ 6.000,00', () => {
  const result = calculateVacation({ salary: 600000, vacationDays: 20, soldDays: 10 }, data);
  assert.equal(result.vacationPay, 400000);
  assert.equal(result.vacationBonus, 133333);
  assert.equal(result.soldPay, 200000);
  assert.equal(result.soldBonus, 66667);
  // INSS só sobre férias + 1/3 (5.333,33); abono e seu 1/3 são isentos
  assert.equal(result.inss.total, 54818);
  // simplificado: base 4.726,13 → 27,5% = 1.299,69 − 908,73 = 390,96
  // redução: 978,62 − 0,133145 × 5.333,33 = 268,51
  assert.equal(result.irrf.tableTax, 39096);
  assert.equal(result.irrf.reduction, 26851);
  assert.equal(result.irrf.tax, 12245);
  assert.equal(result.grossTotal, 800000);
  assert.equal(result.net, 732937);
});

test('médias de horas extras entram na remuneração das férias', () => {
  const result = calculateVacation({ salary: 300000, averageExtras: 60000 }, data);
  assert.equal(result.vacationPay, 360000);
  assert.equal(result.vacationBonus, 120000);
});

test('adiantamento da 1ª parcela do 13º soma metade da remuneração, sem descontos', () => {
  const plain = calculateVacation({ salary: 300000, averageExtras: 20000 }, data);
  const withAdvance = calculateVacation({ salary: 300000, averageExtras: 20000, advanceThirteenth: true }, data);
  assert.equal(withAdvance.thirteenthAdvance, 160000);
  assert.equal(withAdvance.inss.total, plain.inss.total);
  assert.equal(withAdvance.net, plain.net + 160000);
});

test('dependentes reduzem o IR das férias', () => {
  const none = calculateVacation({ salary: 800000 }, data);
  const two = calculateVacation({ salary: 800000, dependents: 2 }, data);
  assert.ok(two.irrf.tax < none.irrf.tax);
});

test('limites de dias seguem a CLT', () => {
  const field = (name) => (error) => error instanceof InputError && error.field === name;
  assert.throws(() => calculateVacation({ salary: 300000, vacationDays: 19, soldDays: 11 }, data), field('soldDays'));
  assert.throws(() => calculateVacation({ salary: 300000, vacationDays: 4 }, data), field('vacationDays'));
  assert.throws(() => calculateVacation({ salary: 300000, vacationDays: 25, soldDays: 10 }, data), field('soldDays'));
  assert.throws(() => calculateVacation({ salary: 0 }, data), field('salary'));
});
