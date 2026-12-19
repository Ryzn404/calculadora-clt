// Para acrescentar um ano: crie <ano>.js com o mesmo formato e registre-o abaixo.
import { InputError } from '../core/errors.js';
import year2026 from './2026.js';

function deepFreeze(object) {
  for (const value of Object.values(object)) {
    if (value && typeof value === 'object') deepFreeze(value);
  }
  return Object.freeze(object);
}

const tables = new Map([[2026, deepFreeze(year2026)]]);

/** Anos com tabela, do mais recente para o mais antigo. */
export const availableYears = Object.freeze([...tables.keys()].sort((a, b) => b - a));

/**
 * @param {number} year
 * @returns {typeof year2026}
 */
export function getYearData(year) {
  const data = tables.get(Number(year));
  if (!data) throw new InputError('year', `Ainda não há tabelas para ${year}.`);
  return data;
}
