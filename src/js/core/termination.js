import { InputError } from './errors.js';
import { applyRateBp, roundDiv } from './money.js';
import { calculateInss } from './inss.js';
import { calculateIrrf } from './irrf.js';
import { thirteenthTaxes } from './thirteenth.js';
import {
  parseDate,
  formatISO,
  addDays,
  completeYears,
  thirteenthAvos,
  vacationAvos,
} from './dates.js';
import { requireCents } from './validate.js';

const COMMERCIAL_MONTH_DAYS = 30;
// Fora disso é erro de digitação (ano 0202, 9999).
const MIN_YEAR = 1950;
const MAX_YEAR = 2100;

/** Tipos de rescisão e as opções de aviso prévio que cada um aceita. */
export const TERMINATION_TYPES = Object.freeze({
  without_cause: ['indemnified', 'worked'],
  agreement: ['indemnified', 'worked'],
  resignation: ['worked', 'not_served', 'waived'],
  for_cause: [],
});

function requireDate(field, value, label) {
  const date = parseDate(value);
  if (!date) throw new InputError(field, `${label} precisa ser uma data válida.`);
  const year = date.getUTCFullYear();
  if (year < MIN_YEAR || year > MAX_YEAR) {
    throw new InputError(field, `${label} precisa ficar entre ${MIN_YEAR} e ${MAX_YEAR}.`);
  }
  return date;
}

/** Dias trabalhados no mês do desligamento (mês comercial de 30 dias). */
function salaryBalanceDays(admission, termination) {
  const day = termination.getUTCDate();
  const lastDay = new Date(Date.UTC(termination.getUTCFullYear(), termination.getUTCMonth() + 1, 0)).getUTCDate();
  const sameMonth =
    admission.getUTCFullYear() === termination.getUTCFullYear() && admission.getUTCMonth() === termination.getUTCMonth();
  const startDay = sameMonth ? admission.getUTCDate() : 1;
  // Mês inteiro vale 30 dias; mês parcial conta os dias corridos (máximo 30).
  if (startDay === 1 && day === lastDay) return COMMERCIAL_MONTH_DAYS;
  return Math.min(day - startDay + 1, COMMERCIAL_MONTH_DAYS);
}

/** Dias comerciais (mês = 30) da admissão até o fim do mês anterior ao desligamento. */
function daysBeforeMonth(admission, termination) {
  const months =
    (termination.getUTCFullYear() - admission.getUTCFullYear()) * 12 +
    termination.getUTCMonth() -
    admission.getUTCMonth();
  if (months === 0) return 0;
  const endOfFirstMonth = new Date(Date.UTC(admission.getUTCFullYear(), admission.getUTCMonth() + 1, 0));
  return salaryBalanceDays(admission, endOfFirstMonth) + (months - 1) * COMMERCIAL_MONTH_DAYS;
}

function noticeDaysFor(type, yearsOfService, rules) {
  if (type === 'for_cause') return 0;
  if (type === 'resignation') return rules.resignationDays; // proporcional só a favor do empregado
  return Math.min(rules.maxDays, rules.baseDays + rules.daysPerYear * yearsOfService);
}

/**
 * Verbas rescisórias de um contrato CLT por prazo indeterminado.
 *
 * @param {{ type: 'without_cause'|'resignation'|'agreement'|'for_cause', salary: number,
 *   admissionDate: string, terminationDate: string,
 *   notice?: 'indemnified'|'worked'|'not_served'|'waived', expiredVacation?: boolean,
 *   fgtsBalance?: number|null, dependents?: number, thirteenthAdvance?: number }} input
 *   valores em centavos; datas "AAAA-MM-DD" (terminationDate = último dia trabalhado / da comunicação)
 * @param {object} yearData tabelas do ano (data/<ano>.js)
 */
export function calculateTermination(input, yearData) {
  const {
    type,
    salary,
    admissionDate,
    terminationDate,
    notice = type === 'resignation' ? 'worked' : 'indemnified',
    expiredVacation = false,
    fgtsBalance = null,
    dependents = 0,
    thirteenthAdvance = 0,
  } = input;

  if (!Object.hasOwn(TERMINATION_TYPES, type)) throw new InputError('type', 'Escolha o tipo de rescisão.');
  requireCents('salary', salary, { positive: true, label: 'O salário' });
  requireCents('thirteenthAdvance', thirteenthAdvance, { label: 'O adiantamento do 13º' });
  if (fgtsBalance !== null) requireCents('fgtsBalance', fgtsBalance, { label: 'O saldo do FGTS' });
  const admission = requireDate('admissionDate', admissionDate, 'A data de admissão');
  const termination = requireDate('terminationDate', terminationDate, 'A data de desligamento');
  if (termination < admission) {
    throw new InputError('terminationDate', 'O desligamento não pode ser antes da admissão.');
  }
  const noticeOptions = TERMINATION_TYPES[type];
  if (noticeOptions.length > 0 && !noticeOptions.includes(notice)) {
    throw new InputError('notice', 'Essa opção de aviso prévio não vale para este tipo de rescisão.');
  }

  // Períodos aquisitivos fechados antes do último dia: só eles podem ter férias vencidas.
  const yearsBefore = completeYears(admission, addDays(termination, -1));
  if (expiredVacation && yearsBefore < 1) {
    throw new InputError('expiredVacation', 'Só há férias vencidas depois de um ano completo de contrato.');
  }

  // Aviso prévio (Lei 12.506/2011; CLT 487 e 484-A).
  const noticeDays = noticeDaysFor(type, completeYears(admission, termination), yearData.notice);
  const indemnified = noticeOptions.length > 0 && notice === 'indemnified';
  const noticeShareBp = type === 'agreement' ? yearData.agreement.noticeShareBp : 10000;
  const noticePay = indemnified
    ? roundDiv(BigInt(salary) * BigInt(noticeDays) * BigInt(noticeShareBp), COMMERCIAL_MONTH_DAYS * 10000)
    : 0;
  const noticePaidDays = indemnified ? (noticeDays * noticeShareBp) / 10000 : 0;
  const noticeDeduction = type === 'resignation' && notice === 'not_served' ? salary : 0;
  // O aviso indenizado integra o tempo de serviço (CLT 487 §1º): projeta 13º e férias.
  const projectedEnd = indemnified ? addDays(termination, noticeDays) : termination;

  const salaryBalance = roundDiv(salary * salaryBalanceDays(admission, termination), COMMERCIAL_MONTH_DAYS);

  // Justa causa: sem 13º proporcional e sem férias proporcionais (Súmula 171 do TST).
  const forCause = type === 'for_cause';
  const thirteenthAvosCount = forCause
    ? 0
    : thirteenthAvos(admission, projectedEnd, termination.getUTCFullYear(), yearData.thirteenth.fractionMinDays);
  const thirteenth = roundDiv(salary * thirteenthAvosCount, 12);
  const vacationAvosCount = forCause ? 0 : vacationAvos(admission, projectedEnd, yearData.vacation.fractionMinDays);
  const proportionalVacation = roundDiv(salary * vacationAvosCount, 12);
  const proportionalVacationBonus = roundDiv(proportionalVacation, yearData.vacation.bonusDivisor);
  // Período aquisitivo que se fecha no último dia ou dentro da projeção do aviso:
  // férias integrais indenizadas (CLT 146 e 487 §1º), sem depender da marcação de vencidas.
  // Vale também na justa causa: é direito já adquirido (CLT 146, caput), e ela não tem projeção.
  const completedPeriods = completeYears(admission, projectedEnd) - yearsBefore;
  const completedVacationPay = salary * completedPeriods;
  const completedVacationBonus = roundDiv(completedVacationPay, yearData.vacation.bonusDivisor);
  const expiredVacationPay = expiredVacation ? salary : 0;
  const expiredVacationBonus = roundDiv(expiredVacationPay, yearData.vacation.bonusDivisor);

  // Tributos: saldo pela tabela mensal; 13º em separado. Aviso e férias indenizados
  // não têm INSS nem IR (Lei 7.713/1988 art. 6º V; IN RFB 1.500/2014 art. 62).
  const inssSalary = calculateInss(salaryBalance, yearData.inss).total;
  const irrfSalary = calculateIrrf(
    { taxableIncome: salaryBalance, inss: inssSalary, dependents },
    yearData.irrf,
  ).tax;
  const taxes13 = thirteenth > 0 ? thirteenthTaxes(thirteenth, dependents, yearData) : null;
  const inssThirteenth = taxes13 ? taxes13.inss.total : 0;
  const irrfThirteenth = taxes13 ? taxes13.irrf.tax : 0;

  const grossTotal =
    salaryBalance +
    noticePay +
    thirteenth +
    proportionalVacation +
    proportionalVacationBonus +
    completedVacationPay +
    completedVacationBonus +
    expiredVacationPay +
    expiredVacationBonus;
  const deductionsTotal =
    inssSalary + irrfSalary + inssThirteenth + irrfThirteenth + noticeDeduction + thirteenthAdvance;

  // FGTS: depósito do mês sobre saldo, aviso indenizado e 13º (não incide sobre férias
  // indenizadas); multa sobre o saldo para fins rescisórios. O FGTS da parte do 13º
  // já adiantada foi depositado quando ela foi paga.
  const thirteenthFgtsBase = Math.max(0, thirteenth - thirteenthAdvance);
  const monthDeposit = applyRateBp(salaryBalance + noticePay + thirteenthFgtsBase, yearData.fgts.depositRateBp);
  const estimated = fgtsBalance === null;
  const balance = estimated
    ? applyRateBp(
        roundDiv(BigInt(salary) * BigInt(daysBeforeMonth(admission, termination)), COMMERCIAL_MONTH_DAYS),
        yearData.fgts.depositRateBp,
      )
    : fgtsBalance;
  const fineRateBp =
    type === 'without_cause' ? yearData.fgts.fineRateBp : type === 'agreement' ? yearData.agreement.fineRateBp : 0;

  return {
    type,
    noticeDays,
    noticePaidDays,
    projectedEnd: formatISO(projectedEnd),
    thirteenthAvos: thirteenthAvosCount,
    vacationAvos: vacationAvosCount,
    salaryBalance,
    noticePay,
    thirteenth,
    proportionalVacation,
    proportionalVacationBonus,
    completedVacationPay,
    completedVacationBonus,
    expiredVacationPay,
    expiredVacationBonus,
    noticeDeduction,
    thirteenthAdvance,
    inssSalary,
    irrfSalary,
    inssThirteenth,
    irrfThirteenth,
    grossTotal,
    deductionsTotal,
    net: Math.max(0, grossTotal - deductionsTotal),
    fgts: {
      balance,
      estimated,
      monthDeposit,
      fineRateBp,
      fine: applyRateBp(balance + monthDeposit, fineRateBp),
    },
  };
}
