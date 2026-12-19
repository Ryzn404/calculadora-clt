import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateIrrf } from '../src/js/core/irrf.js';
import { InputError } from '../src/js/core/errors.js';
import { getYearData } from '../src/js/data/index.js';

const table = getYearData(2026).irrf;

// Exemplos publicados pela Receita Federal em "Exemplos de aplicação da Lei 15.270/2025"
// (gov.br/receitafederal). Lá a contribuição ao INSS é informada como dedução, então ela
// entra aqui como dado de entrada.
test('Receita, exemplo 1: R$ 3.036,00 fica na faixa isenta', () => {
  const result = calculateIrrf({ taxableIncome: 303600, inss: 25773 }, table);
  assert.equal(result.method, 'simplified');
  assert.equal(result.base, 242880);
  assert.equal(result.tableTax, 0);
  assert.equal(result.tax, 0);
});

test('Receita, exemplo 2: R$ 4.000,00 tem imposto de R$ 114,76 zerado pela redução', () => {
  const result = calculateIrrf({ taxableIncome: 400000, inss: 37341 }, table);
  assert.equal(result.method, 'simplified');
  assert.equal(result.base, 339280);
  assert.equal(result.tableTax, 11476);
  assert.equal(result.reduction, 11476);
  assert.equal(result.tax, 0);
});

test('Receita, exemplo 3: R$ 5.000,00 tem imposto de R$ 312,89 zerado pela redução', () => {
  const result = calculateIrrf({ taxableIncome: 500000, inss: 50960 }, table);
  assert.equal(result.base, 439280);
  assert.equal(result.tableTax, 31289);
  assert.equal(result.reduction, 31289);
  assert.equal(result.tax, 0);
});

test('Receita, exemplo 4: R$ 6.000,00 com deduções legais paga R$ 382,88', () => {
  const result = calculateIrrf({ taxableIncome: 600000, inss: 64960 }, table);
  assert.equal(result.method, 'legal');
  assert.equal(result.base, 535040);
  assert.equal(result.rateBp, 2750);
  assert.equal(result.tableTax, 56263);
  assert.equal(result.reduction, 17975);
  assert.equal(result.tax, 38288);
});

test('Receita, exemplo 5: R$ 7.607,20 não tem redução (usa o salário, não a base)', () => {
  const result = calculateIrrf({ taxableIncome: 760720 }, table);
  assert.equal(result.method, 'simplified');
  assert.equal(result.base, 700000);
  assert.equal(result.tableTax, 101627);
  assert.equal(result.reduction, 0);
  assert.equal(result.tax, 101627);
});

test('notícia da Receita: R$ 6.000,00 com desconto simplificado paga R$ 394,54', () => {
  const result = calculateIrrf({ taxableIncome: 600000 }, table);
  assert.equal(result.base, 539280);
  assert.equal(result.tableTax, 57429);
  assert.equal(result.reduction, 17975);
  assert.equal(result.tax, 39454);
});

test('notícia da Receita: R$ 4.500,00 tem imposto de R$ 200,39 zerado', () => {
  const result = calculateIrrf({ taxableIncome: 450000 }, table);
  assert.equal(result.tableTax, 20039);
  assert.equal(result.tax, 0);
});

test('dependentes e pensão entram nas deduções legais', () => {
  // 6.000,00 − (641,51 + 2 × 189,59 + 500,00) = 4.479,31 → 22,5% − 675,49 = 332,35 − 179,75
  const result = calculateIrrf({ taxableIncome: 600000, inss: 64151, dependents: 2, alimony: 50000 }, table);
  assert.equal(result.legalDeductions, 152069);
  assert.equal(result.base, 447931);
  assert.equal(result.tableTax, 33235);
  assert.equal(result.tax, 15260);
});

test('redução com meio centavo é arredondada uma única vez, para cima', () => {
  // 978,62 − 0,133145 × 7.000,00 = 46,605 → 46,61
  const result = calculateIrrf({ taxableIncome: 700000, inss: 78151 }, table);
  assert.equal(result.tableTax, 80135);
  assert.equal(result.reduction, 4661);
  assert.equal(result.tax, 75474);
});

test('redução nunca passa do imposto da tabela', () => {
  const result = calculateIrrf({ taxableIncome: 520000, alimony: 200000 }, table);
  assert.equal(result.tableTax, 8584);
  assert.equal(result.reduction, 8584);
  assert.equal(result.tax, 0);
});

test('fronteiras da redução: R$ 7.350,00 já não tem redução', () => {
  assert.equal(calculateIrrf({ taxableIncome: 735000 }, table).reduction, 0);
  assert.equal(calculateIrrf({ taxableIncome: 500001 }, table).reduction, 31289);
});

test('base nunca fica negativa', () => {
  const result = calculateIrrf({ taxableIncome: 100000, inss: 7500, dependents: 5 }, table);
  assert.equal(result.base, 0);
  assert.equal(result.tax, 0);
});

test('entradas inválidas viram InputError no campo certo', () => {
  const field = (name) => (error) => error instanceof InputError && error.field === name;
  assert.throws(() => calculateIrrf({ taxableIncome: 100000, dependents: -1 }, table), field('dependents'));
  assert.throws(() => calculateIrrf({ taxableIncome: 100000, dependents: 1.5 }, table), field('dependents'));
  assert.throws(() => calculateIrrf({ taxableIncome: 100000, alimony: -1 }, table), field('alimony'));
});
