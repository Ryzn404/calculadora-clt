import { applyRateBp } from './money.js';
import { calculateInss } from './inss.js';
import { calculateIrrf } from './irrf.js';
import { requireCents } from './validate.js';

/**
 * Salário líquido do mês: INSS progressivo, IRRF (com dependentes e pensão),
 * pensão e outros descontos. O FGTS é depósito do empregador, só informativo.
 *
 * @param {{ grossSalary: number, dependents?: number, alimony?: number, otherDeductions?: number }} input
 *   valores em centavos
 * @param {object} yearData tabelas do ano (data/<ano>.js)
 */
export function calculateNetSalary({ grossSalary, dependents = 0, alimony = 0, otherDeductions = 0 }, yearData) {
  requireCents('grossSalary', grossSalary, { positive: true, label: 'O salário bruto' });
  requireCents('otherDeductions', otherDeductions, { label: 'Outros descontos' });

  const inss = calculateInss(grossSalary, yearData.inss);
  const irrf = calculateIrrf({ taxableIncome: grossSalary, inss: inss.total, dependents, alimony }, yearData.irrf);
  const totalDeductions = inss.total + irrf.tax + alimony + otherDeductions;

  return {
    gross: grossSalary,
    inss,
    irrf,
    alimony,
    otherDeductions,
    totalDeductions,
    net: Math.max(0, grossSalary - totalDeductions),
    fgts: applyRateBp(grossSalary, yearData.fgts.depositRateBp),
  };
}
