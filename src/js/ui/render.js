// Monta o HTML dos resultados e da memória de cálculo. Cada função devolve uma string;
// textos vindos de fora (fontes dos dados) passam por esc().
import { formatBRL, formatRateBp } from '../core/money.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(text) {
  return String(text).replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

/** 'AAAA-MM-DD' -> 'DD/MM/AAAA' */
export function formatDateBR(iso) {
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

const plural = (count, one, many) => `${String(count).replace('.', ',')} ${count === 1 ? one : many}`;

// ---------- blocos reutilizáveis ----------

function netBox(label, cents) {
  return `<p class="net"><span class="net-label">${esc(label)}</span><strong class="net-value">${formatBRL(cents)}</strong></p>`;
}

/**
 * @param {Array<{ title: string, rows: Array<[string, number, { optional?: boolean, total?: boolean }?]> }>} groups
 */
function table(caption, groups) {
  const body = groups
    .map(({ title, rows }) => {
      const visible = rows.filter(([, cents, options]) => !(options?.optional && cents === 0));
      if (visible.length === 0) return '';
      const lines = visible
        .map(([label, cents, options]) => {
          const cls = options?.total ? ' class="total"' : '';
          return `<tr${cls}><th scope="row">${label}</th><td>${formatBRL(cents)}</td></tr>`;
        })
        .join('');
      return `<tbody><tr class="group"><th scope="colgroup" colspan="2">${esc(title)}</th></tr>${lines}</tbody>`;
    })
    .join('');
  return `<table class="result-table"><caption class="sr-only">${esc(caption)}</caption>${body}</table>`;
}

function note(text) {
  return `<p class="note">${text}</p>`;
}

function details(title, content) {
  return `<details class="memo"><summary>${esc(title)}</summary><div class="memo-body">${content}</div></details>`;
}

/** Só o número: nas tabelas de colunas estreitas o "R$" vai no cabeçalho. */
const amount = (cents) => formatBRL(cents).replace(/^R\$\s/, '');

function inssDetails(inss, title = 'Memória de cálculo: INSS') {
  const rows = inss.brackets
    .map(
      (bracket) => `<tr>
        <td>${amount(bracket.from)} a ${amount(bracket.upTo)}</td>
        <td>${formatRateBp(bracket.rateBp)}</td>
        <td>${amount(bracket.taxable)}</td>
        <td>${amount(bracket.amount)}</td>
      </tr>`,
    )
    .join('');
  const capped = inss.capped ? note('Salário acima do teto: contribuição limitada.') : '';
  return details(
    title,
    `<p>Base de cálculo: <strong>${formatBRL(inss.base)}</strong>. Cada alíquota incide só sobre a parte da base dentro da faixa.</p>
    <table class="memo-table">
      <thead><tr><th scope="col">Faixa (R$)</th><th scope="col">Alíquota</th><th scope="col">Base na faixa (R$)</th><th scope="col">Valor (R$)</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><th scope="row" colspan="3">Total do INSS</th><td>${amount(inss.total)}</td></tr></tfoot>
    </table>${capped}`,
  );
}

function irrfDetails(irrf, taxableIncome, { title = 'Memória de cálculo: Imposto de Renda', extra = '' } = {}) {
  const legalChosen = irrf.method === 'legal';
  const reduction =
    irrf.reduction > 0
      ? `<tr><th scope="row">Redução da Lei 15.270/2025</th><td>−\u00a0${formatBRL(irrf.reduction)}</td></tr>`
      : '';
  return details(
    title,
    `<table class="memo-table kv">
      <tbody>
        <tr><th scope="row">Rendimento tributável</th><td>${formatBRL(taxableIncome)}</td></tr>
        <tr><th scope="row">Deduções legais (INSS, dependentes, pensão)</th><td>${formatBRL(irrf.legalDeductions)}</td></tr>
        <tr><th scope="row">Desconto simplificado</th><td>${formatBRL(irrf.simplifiedDeduction)}</td></tr>
        <tr><th scope="row">Usado: ${legalChosen ? 'deduções legais' : 'desconto simplificado'}</th><td>${formatBRL(irrf.deduction)}</td></tr>
        <tr><th scope="row">Base de cálculo</th><td>${formatBRL(irrf.base)}</td></tr>
        <tr><th scope="row">Alíquota da faixa</th><td>${formatRateBp(irrf.rateBp)}</td></tr>
        <tr><th scope="row">Parcela a deduzir</th><td>${formatBRL(irrf.bracketDeduction)}</td></tr>
        <tr><th scope="row">Imposto pela tabela</th><td>${formatBRL(irrf.tableTax)}</td></tr>
        ${reduction}
        <tr class="total"><th scope="row">Imposto de Renda final</th><td>${formatBRL(irrf.tax)}</td></tr>
      </tbody>
    </table>
    ${note(
      `Foi usado o ${legalChosen ? 'conjunto de deduções legais' : 'desconto simplificado'}, que é o mais vantajoso: reduz mais a base de cálculo.`,
    )}${extra}`,
  );
}

// ---------- resultados por aba ----------

const OVER_DEDUCTED = 'Os descontos passam do valor a receber, por isso o líquido aparece como zero.';

export function renderSalary(r) {
  return `${netBox('Salário líquido', r.net)}
    ${r.totalDeductions > r.gross ? note(OVER_DEDUCTED) : ''}
    ${table('Resultado do salário líquido', [
      { title: 'Proventos', rows: [['Salário bruto', r.gross]] },
      {
        title: 'Descontos',
        rows: [
          ['INSS', r.inss.total],
          ['Imposto de Renda (IRRF)', r.irrf.tax],
          ['Pensão alimentícia', r.alimony, { optional: true }],
          ['Outros descontos', r.otherDeductions, { optional: true }],
          ['Total de descontos', r.totalDeductions, { total: true }],
        ],
      },
    ])}
    <p class="info"><span>FGTS do mês</span> <strong>${formatBRL(r.fgts)}</strong>
      <small>Depositado pela empresa, não sai do seu salário.</small></p>
    <h3 class="memo-title">Memória de cálculo</h3>
    ${inssDetails(r.inss)}
    ${irrfDetails(r.irrf, r.gross)}`;
}

export function renderVacation(r) {
  return `${netBox('Férias líquidas', r.net)}
    ${table('Resultado das férias', [
      {
        title: 'Proventos',
        rows: [
          [`Férias (${plural(r.vacationDays, 'dia', 'dias')})`, r.vacationPay],
          ['1/3 constitucional das férias', r.vacationBonus],
          [`Abono pecuniário (${plural(r.soldDays, 'dia vendido', 'dias vendidos')})`, r.soldPay, { optional: true }],
          ['1/3 do abono pecuniário', r.soldBonus, { optional: true }],
          ['Adiantamento da 1ª parcela do 13º', r.thirteenthAdvance, { optional: true }],
          ['Total bruto', r.grossTotal, { total: true }],
        ],
      },
      {
        title: 'Descontos',
        rows: [
          ['INSS', r.inss.total],
          ['Imposto de Renda (IRRF)', r.irrf.tax],
        ],
      },
    ])}
    ${note('INSS e IR só sobre férias + 1/3; o IR das férias é calculado separado do salário do mês. Abono pecuniário e seu 1/3 são isentos de INSS e IR.')}
    ${r.thirteenthAdvance > 0 ? note('O adiantamento do 13º vem sem descontos agora: o INSS e o IR saem na 2ª parcela.') : ''}
    <h3 class="memo-title">Memória de cálculo</h3>
    <p class="info"><span>Base mensal (salário + média de extras)</span> <strong>${formatBRL(r.monthlyPay)}</strong></p>
    ${inssDetails(r.inss)}
    ${irrfDetails(r.irrf, r.vacationPay + r.vacationBonus)}`;
}

export function renderThirteenth(r) {
  return `${netBox('13º líquido', r.totalNet)}
    ${table('Resultado do 13º salário', [
      {
        title: 'Proventos',
        rows: [
          [`13º bruto (${r.months}/12)`, r.gross],
        ],
      },
      {
        title: 'Descontos (na 2ª parcela)',
        rows: [
          ['INSS', r.inss.total],
          ['Imposto de Renda (IRRF)', r.irrf.tax],
        ],
      },
      {
        title: 'Parcelas',
        rows: [
          ['1ª parcela, até 30/11 (sem descontos)', r.firstInstallment],
          ['2ª parcela, até 20/12', r.secondInstallment],
          ['Total líquido', r.totalNet, { total: true }],
        ],
      },
    ])}
    <p class="info"><span>FGTS sobre o 13º</span> <strong>${formatBRL(r.fgts)}</strong>
      <small>Depositado pela empresa, não sai do seu 13º.</small></p>
    <h3 class="memo-title">Memória de cálculo</h3>
    <p class="info"><span>Base mensal (salário + média de extras)</span> <strong>${formatBRL(r.monthlyPay)}</strong></p>
    ${inssDetails(r.inss)}
    ${irrfDetails(r.irrf, r.gross)}`;
}

const TERMINATION_NOTES = {
  agreement:
    'Acordo (CLT, art. 484-A): saque de até 80% do saldo do FGTS e sem direito ao seguro-desemprego.',
  resignation: 'Pedido de demissão: sem multa do FGTS e sem saque do saldo.',
  for_cause: 'Dispensa por justa causa: sem multa do FGTS e sem saque do saldo.',
};

export function renderTermination(r, input, tablesYear) {
  const fgts = r.fgts;
  const noticeLabel =
    r.noticePaidDays === r.noticeDays
      ? `Aviso prévio indenizado (${plural(r.noticeDays, 'dia', 'dias')})`
      : `Aviso prévio indenizado (${plural(r.noticePaidDays, 'dia pago', 'dias pagos')} de ${r.noticeDays})`;
  const notes = [];
  if (r.noticePay > 0) {
    notes.push(`O aviso indenizado projeta o fim do contrato até ${formatDateBR(r.projectedEnd)}, o que conta para 13º e férias proporcionais.`);
  }
  if (input.notice === 'worked' && r.noticeDays > 30) {
    notes.push(`Aviso trabalhado de ${r.noticeDays} dias: a conta considera todos trabalhados até a data do desligamento. Se a empresa pagar em dinheiro os dias acima de 30, esse valor não está aqui.`);
  }
  if (Number(input.terminationDate.slice(0, 4)) !== tablesYear) {
    notes.push(`O desligamento não é de ${tablesYear}, mas o cálculo usa as tabelas de ${tablesYear}: INSS e IR podem ser diferentes.`);
  }
  if (TERMINATION_NOTES[input.type]) notes.push(TERMINATION_NOTES[input.type]);
  if (r.noticeDeduction > 0) notes.push('Aviso prévio não cumprido: a empresa pode descontar um salário.');
  const fineText = fgts.fineRateBp > 0 ? `Multa rescisória (${formatRateBp(fgts.fineRateBp)})` : 'Multa rescisória (não há)';
  return `${netBox('Total líquido da rescisão', r.net)}
    ${r.deductionsTotal > r.grossTotal ? note(OVER_DEDUCTED) : ''}
    ${table('Resultado da rescisão', [
      {
        title: 'Proventos',
        rows: [
          ['Saldo de salário', r.salaryBalance],
          [noticeLabel, r.noticePay, { optional: true }],
          [`13º proporcional (${r.thirteenthAvos}/12)`, r.thirteenth, { optional: true }],
          [`Férias proporcionais (${r.vacationAvos}/12)`, r.proportionalVacation, { optional: true }],
          ['1/3 das férias proporcionais', r.proportionalVacationBonus, { optional: true }],
          ['Férias do período completado', r.completedVacationPay, { optional: true }],
          ['1/3 das férias do período completado', r.completedVacationBonus, { optional: true }],
          ['Férias vencidas', r.expiredVacationPay, { optional: true }],
          ['1/3 das férias vencidas', r.expiredVacationBonus, { optional: true }],
          ['Total bruto', r.grossTotal, { total: true }],
        ],
      },
      {
        title: 'Descontos',
        rows: [
          ['INSS sobre o saldo de salário', r.inssSalary, { optional: true }],
          ['IR sobre o saldo de salário', r.irrfSalary, { optional: true }],
          ['INSS sobre o 13º', r.inssThirteenth, { optional: true }],
          ['IR sobre o 13º', r.irrfThirteenth, { optional: true }],
          ['Aviso prévio não cumprido', r.noticeDeduction, { optional: true }],
          ['Adiantamento do 13º já recebido', r.thirteenthAdvance, { optional: true }],
          ['Total de descontos', r.deductionsTotal, { total: true }],
        ],
      },
    ])}
    <h3 class="memo-title">FGTS</h3>
    ${table('FGTS da rescisão', [
      {
        title: 'Pago pela empresa, fora do líquido acima',
        rows: [
          ['Depósito do mês da rescisão', fgts.monthDeposit],
          [fineText, fgts.fine],
          [`Saldo usado no cálculo${fgts.estimated ? ' (estimado)' : ''}`, fgts.balance],
        ],
      },
    ])}
    ${fgts.estimated ? note('Saldo estimado em 8% do salário por mês trabalhado antes do mês da rescisão. Informe o saldo do extrato para um valor mais exato.') : ''}
    ${fgts.fineRateBp > 0 ? note('A multa incide sobre o saldo mais o depósito do mês.') : ''}
    ${note('Aviso e férias indenizados não têm INSS nem IR.')}
    ${notes.map(note).join('')}`;
}

export function renderError(message) {
  return `<p class="placeholder">${esc(message)}</p>`;
}

// ---------- rodapé: fontes geradas dos dados ----------

function collectSources(node, out) {
  if (!node || typeof node !== 'object') return;
  if (node.source?.url) out.push({ label: node.source.label, url: node.source.url, validFrom: node.validFrom });
  if (node.examples?.url) out.push({ label: node.examples.label, url: node.examples.url });
  for (const [key, value] of Object.entries(node)) {
    if (key !== 'source' && key !== 'examples') collectSources(value, out);
  }
}

export function renderSources(yearData) {
  const sources = [];
  collectSources(yearData, sources);
  return sources
    .map(({ label, url, validFrom }) => {
      const since = validFrom ? ` — vigente desde ${formatDateBR(validFrom)}` : '';
      return `<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>${since}</li>`;
    })
    .join('');
}
