import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundDiv, applyRateBp, parseBRL, formatBRL, formatRateBp } from '../src/js/core/money.js';

test('roundDiv arredonda meio centavo para cima', () => {
  assert.equal(roundDiv(5, 2), 3);
  assert.equal(roundDiv(7, 2), 4);
  assert.equal(roundDiv(1, 3), 0);
  assert.equal(roundDiv(2, 3), 1);
  assert.equal(roundDiv(10, 5), 2);
});

test('roundDiv é simétrico para negativos', () => {
  assert.equal(roundDiv(-5, 2), -3);
  assert.equal(roundDiv(-1, 3), 0);
});

test('roundDiv não perde precisão acima de 2^53', () => {
  // 2^53 + 1 não cabe num double; com BigInt o meio é arredondado para cima.
  assert.equal(roundDiv(9007199254740993n, 2n), 4503599627370497);
});

test('roundDiv rejeita divisor zero', () => {
  assert.throws(() => roundDiv(1, 0), RangeError);
});

test('applyRateBp aplica alíquota em pontos-base com um único arredondamento', () => {
  assert.equal(applyRateBp(162100, 750), 12158); // 1.621,00 × 7,5% = 121,575
  assert.equal(applyRateBp(100, 750), 8); // R$ 1,00 × 7,5% = 7,5 centavos → 8
  assert.equal(applyRateBp(0, 1400), 0);
});

test('applyRateBp exige centavos inteiros', () => {
  assert.throws(() => applyRateBp(10.5, 750), TypeError);
});

test('parseBRL entende o formato brasileiro', () => {
  assert.equal(parseBRL('3.500,00'), 350000);
  assert.equal(parseBRL('3500,5'), 350050);
  assert.equal(parseBRL('R$ 1.621'), 162100);
  assert.equal(parseBRL('R$\u00a01.234.567,89'), 123456789);
  assert.equal(parseBRL('  2.000  '), 200000);
  assert.equal(parseBRL('0,01'), 1);
  assert.equal(parseBRL('3500'), 350000);
});

test('parseBRL aceita ponto decimal quando não há vírgula', () => {
  assert.equal(parseBRL('3500.50'), 350050);
  assert.equal(parseBRL('3.5'), 350);
  assert.equal(parseBRL('3.500'), 350000);
});

test('parseBRL devolve null para entradas inválidas', () => {
  for (const text of ['', '   ', 'abc', '-1', '1,234', '1.5.0', '12,3,4', '1.00.000', 'R$', '1e3']) {
    assert.equal(parseBRL(text), null, `"${text}" deveria ser inválido`);
  }
});

test('formatBRL formata centavos como reais', () => {
  assert.equal(formatBRL(350000), 'R$\u00a03.500,00');
  assert.equal(formatBRL(0), 'R$\u00a00,00');
  assert.equal(formatBRL(5), 'R$\u00a00,05');
  assert.equal(formatBRL(123456789), 'R$\u00a01.234.567,89');
  assert.equal(formatBRL(-1234), '-R$\u00a012,34');
});

test('formatRateBp formata alíquotas', () => {
  assert.equal(formatRateBp(750), '7,5%');
  assert.equal(formatRateBp(1400), '14%');
  assert.equal(formatRateBp(2750), '27,5%');
  assert.equal(formatRateBp(0), '0%');
});
