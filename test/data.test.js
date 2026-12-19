import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getYearData, availableYears } from '../src/js/data/index.js';
import { InputError } from '../src/js/core/errors.js';

const OFFICIAL_HOST = /(^|\.)(gov\.br|jus\.br)$/;

function* walk(node, path = 'data') {
  if (node && typeof node === 'object') {
    yield [path, node];
    for (const [key, value] of Object.entries(node)) yield* walk(value, `${path}.${key}`);
  }
}

test('2026 está disponível', () => {
  assert.ok(availableYears.includes(2026));
  assert.equal(getYearData(2026).year, 2026);
});

test('ano sem tabela lança InputError no campo year', () => {
  assert.throws(() => getYearData(1999), (error) => error instanceof InputError && error.field === 'year');
});

test('toda fonte aponta para site oficial em https', () => {
  let sources = 0;
  for (const [path, node] of walk(getYearData(2026))) {
    if ('url' in node) {
      sources += 1;
      const url = new URL(node.url);
      assert.equal(url.protocol, 'https:', path);
      assert.match(url.hostname, OFFICIAL_HOST, path);
      assert.ok(node.label?.length > 10, `${path} precisa de label`);
    }
  }
  assert.ok(sources >= 8);
});

test('todo bloco com fonte tem vigência em data ISO válida', () => {
  for (const [path, node] of walk(getYearData(2026))) {
    if ('source' in node) {
      assert.match(node.validFrom ?? '', /^\d{4}-\d{2}-\d{2}$/, path);
      assert.ok(!Number.isNaN(Date.parse(node.validFrom)), path);
    }
  }
});

test('tabela do INSS 2026 confere com a Portaria Interministerial MPS/MF nº 13/2026', () => {
  const { inss } = getYearData(2026);
  assert.equal(inss.validFrom, '2026-01-01');
  assert.deepEqual(
    inss.brackets.map(({ upTo, rateBp }) => [upTo, rateBp]),
    [
      [162100, 750],
      [290284, 900],
      [435427, 1200],
      [847555, 1400],
    ],
  );
});

test('tabela do IRRF e deduções conferem com a Receita Federal', () => {
  const { irrf } = getYearData(2026);
  assert.deepEqual(
    irrf.brackets.map(({ upTo, rateBp, deduction }) => [upTo, rateBp, deduction]),
    [
      [242880, 0, 0],
      [282665, 750, 18216],
      [375105, 1500, 39416],
      [466468, 2250, 67549],
      [null, 2750, 90873],
    ],
  );
  assert.equal(irrf.dependentDeduction, 18959);
  assert.equal(irrf.simplifiedDeduction, 60720);
});

test('parcelas a deduzir do IRRF mantêm o imposto contínuo nas fronteiras (±1 centavo)', () => {
  const { brackets } = getYearData(2026).irrf;
  for (let i = 0; i < brackets.length - 1; i += 1) {
    const boundary = brackets[i].upTo;
    const below = (boundary * brackets[i].rateBp) / 10000 - brackets[i].deduction;
    const above = (boundary * brackets[i + 1].rateBp) / 10000 - brackets[i + 1].deduction;
    assert.ok(Math.abs(below - above) < 1, `fronteira ${boundary}`);
  }
});

test('redução da Lei 15.270/2025 confere com o art. 3º-A da Lei 9.250/1995', () => {
  const { reduction } = getYearData(2026).irrf;
  assert.equal(reduction.validFrom, '2026-01-01');
  assert.deepEqual(
    [reduction.fullUpTo, reduction.maxReduction, reduction.partialUpTo, reduction.constant],
    [500000, 31289, 735000, 97862],
  );
  assert.equal(reduction.factorNumerator / reduction.factorDenominator, 0.133145);
});

test('regras trabalhistas usadas nas calculadoras', () => {
  const data = getYearData(2026);
  assert.deepEqual(
    [data.fgts.depositRateBp, data.fgts.fineRateBp, data.agreement.fineRateBp, data.agreement.noticeShareBp],
    [800, 4000, 2000, 5000],
  );
  assert.deepEqual([data.notice.baseDays, data.notice.daysPerYear, data.notice.maxDays], [30, 3, 90]);
  assert.deepEqual(
    [data.vacation.entitlementDays, data.vacation.bonusDivisor, data.vacation.soldMaxDivisor, data.vacation.minPeriodDays, data.vacation.fractionMinDays],
    [30, 3, 3, 5, 15],
  );
  assert.deepEqual([data.thirteenth.fractionMinDays, data.thirteenth.firstInstallmentShareBp], [15, 5000]);
});

test('dados do ano são imutáveis', () => {
  const data = getYearData(2026);
  assert.throws(() => {
    data.inss.brackets[0].rateBp = 0;
  }, TypeError);
});
