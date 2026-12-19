import { InputError } from './errors.js';

/**
 * Garante um valor em centavos inteiro e não negativo.
 * @param {string} field
 * @param {unknown} value
 * @param {{ positive?: boolean, label?: string }} [options]
 * @returns {number}
 */
export function requireCents(field, value, { positive = false, label = 'O valor' } = {}) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new InputError(field, `${label} precisa ser um valor em reais, zero ou maior.`);
  }
  if (positive && value === 0) throw new InputError(field, `${label} precisa ser maior que zero.`);
  return value;
}

/**
 * Garante um número inteiro dentro do intervalo.
 * @param {string} field
 * @param {unknown} value
 * @param {{ min?: number, max?: number, label?: string }} [options]
 * @returns {number}
 */
export function requireInteger(field, value, { min = 0, max = Number.MAX_SAFE_INTEGER, label = 'O valor' } = {}) {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    const range = max === Number.MAX_SAFE_INTEGER ? `${min} ou mais` : `entre ${min} e ${max}`;
    throw new InputError(field, `${label} precisa ser um número inteiro ${range}.`);
  }
  return value;
}
