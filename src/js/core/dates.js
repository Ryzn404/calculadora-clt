// Datas de calendário em UTC (sem fuso), suficientes para contar dias, meses e anos de serviço.

const DAY_MS = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * @param {string} iso "AAAA-MM-DD"
 * @returns {Date|null} meia-noite UTC, ou null se a data não existir
 */
export function parseDate(iso) {
  const match = typeof iso === 'string' ? iso.match(ISO_DATE) : null;
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const exists = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return exists ? date : null;
}

/** @param {Date} date @returns {string} "AAAA-MM-DD" */
export const formatISO = (date) => date.toISOString().slice(0, 10);

/** @param {Date} date @param {number} days */
export const addDays = (date, days) => new Date(date.getTime() + days * DAY_MS);

/** Dias entre duas datas, contando as duas pontas. */
export const daysInclusive = (from, to) => Math.round((to.getTime() - from.getTime()) / DAY_MS) + 1;

/**
 * Soma meses. Se o mês de destino não tem o mesmo dia (31/01 + 1 mês), vence no
 * primeiro dia do mês seguinte, como manda o art. 132, §3º, do Código Civil.
 * @param {Date} date
 * @param {number} months
 */
export function addMonths(date, months) {
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  const year = target.getUTCFullYear();
  const month = target.getUTCMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = date.getUTCDate();
  return day <= lastDay ? new Date(Date.UTC(year, month, day)) : new Date(Date.UTC(year, month + 1, 1));
}

/** @param {Date} date @param {number} years */
export const addYears = (date, years) => addMonths(date, years * 12);

function countWhole(start, end, step) {
  const limit = addDays(end, 1);
  let count = 0;
  while (step(start, count + 1) <= limit) count += 1;
  return count;
}

/** Anos completos de serviço entre start e end (as duas datas trabalhadas). */
export const completeYears = (start, end) => countWhole(start, end, addYears);

/** Meses completos de serviço entre start e end (as duas datas trabalhadas). */
export const completeMonths = (start, end) => countWhole(start, end, addMonths);

/**
 * Avos de 13º: meses do calendário, a partir de 1º de janeiro de fromYear (ou da
 * admissão, se for depois), com pelo menos minDays dias de serviço até end.
 * Se end cai no ano seguinte (projeção do aviso), os meses de lá também contam.
 * @param {Date} start admissão
 * @param {Date} end último dia, já com a projeção do aviso
 * @param {number} fromYear ano do desligamento
 * @param {number} [minDays]
 */
export function thirteenthAvos(start, end, fromYear, minDays = 15) {
  const yearStart = new Date(Date.UTC(fromYear, 0, 1));
  const first = start > yearStart ? start : yearStart;
  let avos = 0;
  let year = first.getUTCFullYear();
  let month = first.getUTCMonth();
  while (Date.UTC(year, month, 1) <= end.getTime()) {
    const monthStart = new Date(Date.UTC(year, month, 1));
    const monthEnd = new Date(Date.UTC(year, month + 1, 0));
    const from = first > monthStart ? first : monthStart;
    const to = end < monthEnd ? end : monthEnd;
    if (to >= from && daysInclusive(from, to) >= minDays) avos += 1;
    month += 1;
    if (month === 12) {
      month = 0;
      year += 1;
    }
  }
  return avos;
}

/**
 * Avos de férias proporcionais: meses do período aquisitivo em curso (que começa no
 * último aniversário da admissão); a fração de minDays dias ou mais conta como mês.
 * @param {Date} admission
 * @param {Date} end último dia, já com a projeção do aviso
 * @param {number} [minDays]
 */
export function vacationAvos(admission, end, minDays = 15) {
  const periodStart = addYears(admission, completeYears(admission, end));
  if (periodStart > end) return 0;
  const months = completeMonths(periodStart, end);
  const remainderStart = addMonths(periodStart, months);
  const remainder = remainderStart <= end ? daysInclusive(remainderStart, end) : 0;
  return months + (remainder >= minDays ? 1 : 0);
}
