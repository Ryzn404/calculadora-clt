import { InputError } from './errors.js';
import { applyRateBp, roundDiv } from './money.js';
import { calculateInss } from './inss.js';
import { calculateIrrf } from './irrf.js';
import { requireCents, requireInteger } from './validate.js';

const COMMERCIAL_MONTH_DAYS = 30;

/**
 * Férias gozadas: remuneração dos dias + 1/3, abono pecuniário (venda de até 1/3)
 * e, se pedido, o adiantamento da 1ª parcela do 13º.
 * INSS e IR incidem só sobre férias + 1/3, com o IR calculado em separado dos
 * demais rendimentos do mês (IN RFB 1.500/2014, art. 29). Abono e seu 1/3 são isentos.
 *
 * @param {{ salary: number, averageExtras?: number, vacationDays?: number, soldDays?: number,
 *   advanceThirteenth?: boolean, dependents?: number }} input valores em centavos
 * @param {object} yearData tabelas do ano (data/<ano>.js)
 */
export function calculateVacation(
  { salary, averageExtras = 0, vacationDays = 30, soldDays = 0, advanceThirteenth = false, dependents = 0 },
  yearData,
) {
  const rules = yearData.vacation;
  requireCents('salary', salary, { positive: true, label: 'O salário' });
  requireCents('averageExtras', averageExtras, { label: 'A média de adicionais' });
  const maxSold = Math.floor(rules.entitlementDays / rules.soldMaxDivisor);
  requireInteger('soldDays', soldDays, { min: 0, max: maxSold, label: 'Os dias vendidos' });
  requireInteger('vacationDays', vacationDays, {
    min: rules.minPeriodDays,
    max: rules.entitlementDays,
    label: 'Os dias de férias',
  });
  if (vacationDays + soldDays > rules.entitlementDays) {
    throw new InputError('soldDays', `Dias de férias + dias vendidos não podem passar de ${rules.entitlementDays}.`);
  }

  const monthlyPay = salary + averageExtras;
  const vacationPay = roundDiv(monthlyPay * vacationDays, COMMERCIAL_MONTH_DAYS);
  const vacationBonus = roundDiv(vacationPay, rules.bonusDivisor);
  const soldPay = roundDiv(monthlyPay * soldDays, COMMERCIAL_MONTH_DAYS);
  const soldBonus = roundDiv(soldPay, rules.bonusDivisor);

  const taxable = vacationPay + vacationBonus;
  const inss = calculateInss(taxable, yearData.inss);
  const irrf = calculateIrrf({ taxableIncome: taxable, inss: inss.total, dependents }, yearData.irrf);
  const thirteenthAdvance = advanceThirteenth
    ? applyRateBp(monthlyPay, yearData.thirteenth.firstInstallmentShareBp)
    : 0;

  const grossTotal = taxable + soldPay + soldBonus + thirteenthAdvance;
  return {
    monthlyPay,
    vacationDays,
    soldDays,
    vacationPay,
    vacationBonus,
    soldPay,
    soldBonus,
    thirteenthAdvance,
    grossTotal,
    inss,
    irrf,
    net: grossTotal - inss.total - irrf.tax,
  };
}
