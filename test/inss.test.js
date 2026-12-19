import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateInss } from '../src/js/core/inss.js';
import { getYearData } from '../src/js/data/index.js';

const table = getYearData(2026).inss;

// Conferência à mão, faixa a faixa (2026):
// 1ª faixa cheia: 1.621,00 × 7,5% = 121,575
// 2ª faixa cheia: (2.902,84 − 1.621,00) × 9% = 115,3656
// 3ª faixa cheia: (4.354,27 − 2.902,84) × 12% = 174,1716
// 4ª faixa cheia: (8.475,55 − 4.354,27) × 14% = 576,9792
const cases = [
  ['salário mínimo 1.621,00', 162100, 12158], // 121,575 → 121,58
  ['3.000,00', 300000, 24860], // 121,575 + 115,3656 + 97,16 × 12% (11,6592) = 248,5998
  ['5.000,00', 500000, 50151], // 411,1122 + 645,73 × 14% (90,4022) = 501,5144
  ['teto 8.475,55', 847555, 98809], // 121,575 + 115,3656 + 174,1716 + 576,9792 = 988,0914
];

for (const [name, gross, expected] of cases) {
  test(`INSS 2026 sobre ${name}`, () => {
    assert.equal(calculateInss(gross, table).total, expected);
  });
}

test('salário acima do teto contribui só até o teto', () => {
  const result = calculateInss(1000000, table);
  assert.equal(result.total, 98809);
  assert.equal(result.capped, true);
});

test('abaixo do teto não marca capped', () => {
  assert.equal(calculateInss(500000, table).capped, false);
});

test('salário zero não contribui', () => {
  const result = calculateInss(0, table);
  assert.equal(result.total, 0);
  assert.equal(result.brackets.length, 0);
});

test('detalhe por faixa soma exatamente o total', () => {
  for (const gross of [162100, 300000, 500000, 1000000, 416667]) {
    const result = calculateInss(gross, table);
    const sum = result.brackets.reduce((acc, bracket) => acc + bracket.amount, 0);
    assert.equal(sum, result.total, `salário ${gross}`);
  }
});

test('detalhe por faixa mostra base e alíquota de cada faixa usada', () => {
  const { brackets } = calculateInss(300000, table);
  assert.deepEqual(
    brackets.map(({ from, upTo, rateBp, taxable }) => [from, upTo, rateBp, taxable]),
    [
      [0, 162100, 750, 162100],
      [162100, 290284, 900, 128184],
      [290284, 435427, 1200, 9716],
    ],
  );
});

test('valor negativo ou não inteiro é rejeitado', () => {
  assert.throws(() => calculateInss(-1, table), RangeError);
  assert.throws(() => calculateInss(10.5, table), RangeError);
});
