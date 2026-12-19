import { roundDiv } from './money.js';

/**
 * Contribuição do empregado ao INSS, com alíquotas progressivas por faixa.
 * A soma exata de todas as faixas é arredondada uma única vez (meio centavo para cima).
 *
 * @param {number} grossCents salário de contribuição em centavos
 * @param {{ brackets: { upTo: number, rateBp: number }[] }} inssTable
 * @returns {{ total: number, capped: boolean, base: number,
 *   brackets: { from: number, upTo: number, rateBp: number, taxable: number, amount: number }[] }}
 */
export function calculateInss(grossCents, inssTable) {
  if (!Number.isSafeInteger(grossCents) || grossCents < 0) {
    throw new RangeError('Salário de contribuição deve ser um valor inteiro em centavos, não negativo');
  }
  const ceiling = inssTable.brackets.at(-1).upTo;
  const base = Math.min(grossCents, ceiling);

  let exact = 0n; // centavos × pontos-base
  const brackets = [];
  let from = 0;
  for (const { upTo, rateBp } of inssTable.brackets) {
    if (base <= from) break;
    const taxable = Math.min(base, upTo) - from;
    const product = BigInt(taxable) * BigInt(rateBp);
    exact += product;
    brackets.push({ from, upTo, rateBp, taxable, amount: roundDiv(product, 10000n) });
    from = upTo;
  }

  const total = roundDiv(exact, 10000n);
  if (brackets.length > 0) {
    // O detalhe por faixa é só exibição: a última faixa absorve a diferença de arredondamento.
    const shown = brackets.reduce((sum, bracket) => sum + bracket.amount, 0);
    brackets.at(-1).amount += total - shown;
  }
  return { total, capped: grossCents > ceiling, base, brackets };
}
