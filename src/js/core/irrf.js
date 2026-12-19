import { applyRateBp, roundDiv } from './money.js';
import { requireCents, requireInteger } from './validate.js';

/**
 * Redução do art. 3º-A da Lei 9.250/1995 (Lei 15.270/2025). Usa os rendimentos
 * tributáveis brutos, não a base de cálculo, e fica limitada ao imposto da tabela.
 */
function reductionFor(taxableIncome, tableTax, rule) {
  if (!rule || tableTax === 0) return 0;
  let reduction = 0;
  if (taxableIncome <= rule.fullUpTo) {
    reduction = rule.maxReduction;
  } else if (taxableIncome <= rule.partialUpTo) {
    // constant − fator × renda, calculado exato e arredondado uma única vez.
    const exact =
      BigInt(rule.constant) * BigInt(rule.factorDenominator) - BigInt(rule.factorNumerator) * BigInt(taxableIncome);
    reduction = Math.max(0, roundDiv(exact, rule.factorDenominator));
  }
  return Math.min(reduction, tableTax);
}

/**
 * Imposto de renda retido na fonte, incidência mensal (também usado em separado
 * para férias e 13º).
 *
 * @param {{ taxableIncome: number, inss?: number, dependents?: number, alimony?: number }} input
 *   valores em centavos; dependents é quantidade
 * @param {object} irrfTable tabela do ano (data/<ano>.js → irrf)
 */
export function calculateIrrf({ taxableIncome, inss = 0, dependents = 0, alimony = 0 }, irrfTable) {
  requireCents('taxableIncome', taxableIncome, { label: 'O rendimento tributável' });
  requireCents('inss', inss, { label: 'A contribuição ao INSS' });
  requireInteger('dependents', dependents, { min: 0, max: 99, label: 'O número de dependentes' });
  requireCents('alimony', alimony, { label: 'A pensão alimentícia' });

  const legalDeductions = inss + dependents * irrfTable.dependentDeduction + alimony;
  const simplifiedDeduction = irrfTable.simplifiedDeduction;
  const method = simplifiedDeduction > legalDeductions ? 'simplified' : 'legal';
  const deduction = method === 'simplified' ? simplifiedDeduction : legalDeductions;
  const base = Math.max(0, taxableIncome - deduction);

  const bracket = irrfTable.brackets.find(({ upTo }) => upTo === null || base <= upTo);
  const tableTax = Math.max(0, applyRateBp(base, bracket.rateBp) - bracket.deduction);
  const reduction = reductionFor(taxableIncome, tableTax, irrfTable.reduction);

  return {
    legalDeductions,
    simplifiedDeduction,
    method,
    deduction,
    base,
    rateBp: bracket.rateBp,
    bracketDeduction: bracket.deduction,
    tableTax,
    reduction,
    tax: tableTax - reduction,
  };
}
