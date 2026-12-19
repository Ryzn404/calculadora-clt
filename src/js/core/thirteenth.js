import { applyRateBp, roundDiv } from './money.js';
import { calculateInss } from './inss.js';
import { calculateIrrf } from './irrf.js';
import { requireCents, requireInteger } from './validate.js';

/**
 * INSS e IR do 13º, calculados em separado da folha do mês. O IR é exclusivo na fonte
 * e também recebe a redução da Lei 15.270/2025 (art. 3º-A, §3º, da Lei 9.250/1995).
 *
 * @param {number} grossCents valor bruto do 13º
 * @param {number} dependents
 * @param {object} yearData
 */
export function thirteenthTaxes(grossCents, dependents, yearData) {
  const inss = calculateInss(grossCents, yearData.inss);
  const irrf = calculateIrrf({ taxableIncome: grossCents, inss: inss.total, dependents }, yearData.irrf);
  return { inss, irrf };
}

/**
 * 13º salário: 1/12 da remuneração por mês trabalhado. A 1ª parcela (até 30/11) é
 * metade do bruto, sem descontos; a 2ª (até 20/12) traz o INSS e o IR do total.
 *
 * @param {{ salary: number, averageExtras?: number, months?: number, dependents?: number }} input
 * @param {object} yearData tabelas do ano (data/<ano>.js)
 */
export function calculateThirteenth({ salary, averageExtras = 0, months = 12, dependents = 0 }, yearData) {
  requireCents('salary', salary, { positive: true, label: 'O salário' });
  requireCents('averageExtras', averageExtras, { label: 'A média de adicionais' });
  requireInteger('months', months, { min: 1, max: 12, label: 'Os meses trabalhados' });

  const monthlyPay = salary + averageExtras;
  const gross = roundDiv(monthlyPay * months, 12);
  const firstInstallment = applyRateBp(gross, yearData.thirteenth.firstInstallmentShareBp);
  const { inss, irrf } = thirteenthTaxes(gross, dependents, yearData);
  const secondInstallment = gross - firstInstallment - inss.total - irrf.tax;

  return {
    monthlyPay,
    months,
    gross,
    firstInstallment,
    inss,
    irrf,
    secondInstallment,
    totalNet: firstInstallment + secondInstallment,
    fgts: applyRateBp(gross, yearData.fgts.depositRateBp),
  };
}
