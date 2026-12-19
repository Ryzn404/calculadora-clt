import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateNetSalary } from '../src/js/core/salary.js';
import { InputError } from '../src/js/core/errors.js';
import { getYearData } from '../src/js/data/index.js';

const data = getYearData(2026);

// Casos conferidos à mão com as tabelas de 2026.
const cases = [
  // [nome, entrada, INSS, IRRF, líquido]
  ['R$ 3.000,00', { grossSalary: 300000 }, 24860, 0, 275140],
  // INSS 501,51 < 607,20 → simplificado → base 4.392,80 → 312,89 − 312,89
  ['R$ 5.000,00', { grossSalary: 500000 }, 50151, 0, 449849],
  // INSS 641,51 → base 5.358,49 → 27,5% = 1.473,58 − 908,73 = 564,85 − 179,75 = 385,10
  ['R$ 6.000,00', { grossSalary: 600000 }, 64151, 38510, 497339],
  // base 4.479,31 → 332,35 − 179,75 = 152,60; líquido também desconta a pensão
  ['R$ 6.000,00 com 2 dependentes e pensão', { grossSalary: 600000, dependents: 2, alimony: 50000 }, 64151, 15260, 470589],
  // INSS no teto 988,09; base 8.822,32 → 2.426,14 − 908,73 = 1.517,41 (sem redução)
  ['R$ 10.000,00 com 1 dependente', { grossSalary: 1000000, dependents: 1 }, 98809, 151741, 749450],
];

for (const [name, input, inss, irrf, net] of cases) {
  test(`salário líquido: ${name}`, () => {
    const result = calculateNetSalary(input, data);
    assert.equal(result.inss.total, inss);
    assert.equal(result.irrf.tax, irrf);
    assert.equal(result.net, net);
  });
}

test('outros descontos reduzem o líquido mas não a base do IR', () => {
  const plain = calculateNetSalary({ grossSalary: 600000 }, data);
  const withOther = calculateNetSalary({ grossSalary: 600000, otherDeductions: 36000 }, data);
  assert.equal(withOther.irrf.tax, plain.irrf.tax);
  assert.equal(withOther.net, plain.net - 36000);
  assert.equal(withOther.totalDeductions, plain.totalDeductions + 36000);
});

test('FGTS de 8% é informado à parte e não sai do salário', () => {
  const result = calculateNetSalary({ grossSalary: 300000 }, data);
  assert.equal(result.fgts, 24000);
  assert.equal(result.net, 300000 - result.inss.total - result.irrf.tax);
});

test('salário ausente ou zero é recusado no campo grossSalary', () => {
  for (const grossSalary of [0, null, undefined, -100]) {
    assert.throws(
      () => calculateNetSalary({ grossSalary }, data),
      (error) => error instanceof InputError && error.field === 'grossSalary',
    );
  }
});

test('descontos maiores que o salário não deixam o líquido negativo', () => {
  const result = calculateNetSalary({ grossSalary: 200000, otherDeductions: 500000 }, data);
  assert.equal(result.net, 0);
});
