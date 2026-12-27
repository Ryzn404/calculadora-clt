// Dinheiro em centavos inteiros. Nenhum cálculo de valor usa ponto flutuante:
// multiplicações por alíquota são feitas em BigInt e arredondadas uma única vez.

const toBigInt = (value) => (typeof value === 'bigint' ? value : BigInt(value));

/**
 * Divide e arredonda para o inteiro mais próximo; o meio vai para longe do zero
 * (meio centavo para cima nos valores positivos).
 * @param {number|bigint} numerator inteiro
 * @param {number|bigint} denominator inteiro diferente de zero
 * @returns {number}
 */
export function roundDiv(numerator, denominator) {
  let num = toBigInt(numerator);
  let den = toBigInt(denominator);
  if (den === 0n) throw new RangeError('Divisão por zero');
  if (den < 0n) {
    num = -num;
    den = -den;
  }
  const negative = num < 0n;
  const abs = negative ? -num : num;
  const rounded = (abs * 2n + den) / (den * 2n);
  return Number(negative ? -rounded : rounded);
}

/**
 * Aplica uma alíquota em pontos-base (1% = 100 bp) sobre centavos.
 * @param {number} cents inteiro seguro
 * @param {number} rateBp inteiro
 * @returns {number} centavos arredondados
 */
export function applyRateBp(cents, rateBp) {
  if (!Number.isSafeInteger(cents) || !Number.isSafeInteger(rateBp)) {
    throw new TypeError('Valores devem ser inteiros (centavos e pontos-base)');
  }
  return roundDiv(BigInt(cents) * BigInt(rateBp), 10000n);
}

const GROUPED = /^\d{1,3}(?:\.\d{3})+$/;
const PLAIN = /^\d+$/;

function integerPart(text) {
  if (PLAIN.test(text)) return text;
  if (GROUPED.test(text)) return text.replaceAll('.', '');
  return null;
}

/**
 * Lê um valor digitado em reais ("3.500,00", "R$ 1.621", "3500.50") e devolve centavos.
 * @param {string} text
 * @returns {number|null} centavos, ou null se vazio/inválido/negativo
 */
export function parseBRL(text) {
  if (typeof text !== 'string') return null;
  const clean = text.replace(/^\s*R\$/, '').replace(/[\s\u00a0]/g, '');
  if (clean === '') return null;

  let intText;
  let decText = '';
  if (clean.includes(',')) {
    const parts = clean.split(',');
    if (parts.length !== 2 || !/^\d{1,2}$/.test(parts[1])) return null;
    intText = integerPart(parts[0]);
    decText = parts[1];
  } else {
    const decimalPoint = clean.match(/^(\d+)\.(\d{1,2})$/);
    if (decimalPoint) {
      intText = decimalPoint[1];
      decText = decimalPoint[2];
    } else {
      intText = integerPart(clean);
    }
  }
  if (intText === null) return null;

  const cents = Number(intText) * 100 + Number(decText.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}

/**
 * @param {number} cents
 * @returns {string} "R$ 1.234,56", com espaço que não quebra linha
 */
export function formatBRL(cents) {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const reais = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const centavos = String(abs % 100).padStart(2, '0');
  return `${negative ? '-' : ''}R$\u00a0${reais},${centavos}`;
}

/**
 * @param {number} rateBp pontos-base
 * @returns {string} "7,5%"
 */
export function formatRateBp(rateBp) {
  const whole = Math.trunc(rateBp / 100);
  const fraction = String(Math.abs(rateBp % 100)).padStart(2, '0').replace(/0+$/, '');
  return `${whole}${fraction ? `,${fraction}` : ''}%`;
}
