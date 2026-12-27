import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getYearData } from '../src/js/data/index.js';
import { calculateNetSalary } from '../src/js/core/salary.js';
import { calculateVacation } from '../src/js/core/vacation.js';
import { calculateThirteenth } from '../src/js/core/thirteenth.js';
import { calculateTermination } from '../src/js/core/termination.js';
import { renderSalary, renderVacation, renderThirteenth, renderTermination } from '../src/js/ui/render.js';
import { tabFromHash } from '../src/js/ui/tabs.js';

const data = getYearData(2026);
const taxable = (html) => /Rendimento tributável<\/th><td>([^<]+)</.exec(html)[1];
const termination = (input) => {
  const full = { type: 'without_cause', salary: 300000, admissionDate: '2023-03-01', terminationDate: '2026-06-15', ...input };
  return renderTermination(calculateTermination(full, data), full, data.year);
};

test('memória do IR mostra o rendimento inteiro, não a base limitada ao teto do INSS', () => {
  assert.equal(taxable(renderSalary(calculateNetSalary({ grossSalary: 1000000 }, data))), 'R$\u00a010.000,00');
  assert.equal(taxable(renderVacation(calculateVacation({ salary: 900000 }, data))), 'R$\u00a012.000,00');
  assert.equal(taxable(renderThirteenth(calculateThirteenth({ salary: 1000000 }, data))), 'R$\u00a010.000,00');
});

test('avisa quando os descontos passam do salário', () => {
  const html = (otherDeductions) => renderSalary(calculateNetSalary({ grossSalary: 200000, otherDeductions }, data));
  assert.match(html(300000), /líquido aparece como zero/);
  assert.doesNotMatch(html(0), /líquido aparece como zero/);
});

test('13º: a 1ª parcela aparece só no grupo das parcelas', () => {
  const html = renderThirteenth(calculateThirteenth({ salary: 420000 }, data));
  assert.equal(html.match(/1ª parcela, até/g).length, 1);
});

test('rescisão: avisos de ano sem tabela, aviso trabalhado longo e multa', () => {
  assert.match(termination({ terminationDate: '2024-06-15' }), /tabelas de 2026/);
  assert.doesNotMatch(termination({}), /tabelas de 2026/);
  assert.match(termination({ notice: 'worked' }), /Aviso trabalhado de 39 dias/);
  assert.doesNotMatch(termination({ type: 'for_cause' }), /A multa incide/);
});

test('tabFromHash só aceita abas que existem', () => {
  const ids = ['salario', 'rescisao'];
  assert.equal(tabFromHash('#rescisao', ids), 'rescisao');
  assert.equal(tabFromHash('#conteudo', ids), null);
  assert.equal(tabFromHash('#constructor', ids), null);
  assert.equal(tabFromHash('', ids), null);
});

test('férias: o adiantamento do 13º não é chamado de isento', () => {
  const html = (advanceThirteenth) => renderVacation(calculateVacation({ salary: 380000, advanceThirteenth }, data));
  assert.match(html(true), /adiantamento do 13º vem sem descontos agora/);
  assert.doesNotMatch(html(true), /13º são isentos/);
  assert.doesNotMatch(html(false), /adiantamento do 13º/);
});
