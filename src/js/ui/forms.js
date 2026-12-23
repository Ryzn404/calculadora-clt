// Leitura e validação dos campos de formulário. Funções puras: só dependem de
// `form.elements[nome]` (com `value` e, nos checkboxes, `checked`), o que permite testá-las sem DOM.
import { InputError } from '../core/errors.js';
import { formatBRL, parseBRL } from '../core/money.js';

// Limite de digitação: bem acima de qualquer caso real e longe do limite dos inteiros seguros.
const MAX_MONEY_CENTS = 10_000_000_000;
const MONEY_MESSAGE = 'Informe um valor em reais, como 3.500,00.';

function rawValue(form, name) {
  const element = form.elements[name];
  return element && typeof element.value === 'string' ? element.value.trim() : '';
}

/**
 * Lê um campo de dinheiro em reais e devolve centavos.
 * @param {{ elements: object }} form
 * @param {string} name
 * @param {{ required?: boolean, emptyValue?: number|null }} [options] valor devolvido quando vazio e não obrigatório
 * @returns {number|null}
 */
export function readMoney(form, name, { required = false, emptyValue = 0 } = {}) {
  const text = rawValue(form, name);
  if (text === '') {
    if (required) throw new InputError(name, MONEY_MESSAGE);
    return emptyValue;
  }
  const cents = parseBRL(text);
  if (cents === null) throw new InputError(name, MONEY_MESSAGE);
  if (cents > MAX_MONEY_CENTS) throw new InputError(name, `Informe um valor de até ${formatBRL(MAX_MONEY_CENTS)}.`);
  return cents;
}

/**
 * Lê um número inteiro dentro de um intervalo.
 * @param {{ elements: object }} form
 * @param {string} name
 * @param {{ min?: number, max?: number, label?: string, emptyValue?: number }} [options] emptyValue: valor quando vazio; sem ele, vazio é erro
 * @returns {number}
 */
export function readInt(form, name, { min = 0, max, label = 'Este campo', emptyValue } = {}) {
  const text = rawValue(form, name);
  // Com texto inválido, o input numérico devolve value vazio e badInput verdadeiro.
  const refused = Boolean(form.elements[name]?.validity?.badInput);
  if (text === '' && !refused && emptyValue !== undefined) return emptyValue;
  const value = /^\d+$/.test(text) ? Number(text) : NaN;
  const inRange = Number.isSafeInteger(value) && value >= min && (max === undefined || value <= max);
  if (!inRange) {
    const range = max === undefined ? `de ${min} ou mais` : `de ${min} a ${max}`;
    const verb = label.startsWith('Os ') ? 'precisam' : 'precisa';
    throw new InputError(name, `${label} ${verb} ser um número inteiro ${range}.`);
  }
  return value;
}

/**
 * Lê uma data "AAAA-MM-DD" (valor de input type="date").
 * @param {{ elements: object }} form
 * @param {string} name
 * @param {string} [label] ex.: "A data de admissão"
 * @returns {string}
 */
export function readDate(form, name, label = 'A data') {
  const text = rawValue(form, name);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (match) {
    const [year, month, day] = match.slice(1).map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
      return text;
    }
  }
  throw new InputError(name, `${label} precisa ser uma data válida.`);
}

/**
 * @param {{ elements: object }} form
 * @param {string} name
 * @returns {boolean}
 */
export function readCheckbox(form, name) {
  return Boolean(form.elements[name]?.checked);
}
