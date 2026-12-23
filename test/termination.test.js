import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateTermination } from '../src/js/core/termination.js';
import { InputError } from '../src/js/core/errors.js';
import { getYearData } from '../src/js/data/index.js';

const data = getYearData(2026);
const field = (name) => (error) => error instanceof InputError && error.field === name;

test('sem justa causa com aviso indenizado (3 anos de casa)', () => {
  const r = calculateTermination(
    {
      type: 'without_cause',
      salary: 300000,
      admissionDate: '2023-03-01',
      terminationDate: '2026-06-15',
      notice: 'indemnified',
      fgtsBalance: 1000000,
    },
    data,
  );
  assert.equal(r.noticeDays, 39); // 30 + 3 × 3 anos
  assert.equal(r.noticePay, 390000);
  assert.equal(r.projectedEnd, '2026-07-24');
  assert.equal(r.salaryBalance, 150000); // 15 dias
  assert.equal(r.thirteenthAvos, 7);
  assert.equal(r.thirteenth, 175000);
  assert.equal(r.vacationAvos, 5);
  assert.equal(r.proportionalVacation, 125000);
  assert.equal(r.proportionalVacationBonus, 41667);
  assert.equal(r.inssSalary, 11250);
  assert.equal(r.inssThirteenth, 13319);
  assert.equal(r.irrfSalary + r.irrfThirteenth, 0);
  assert.equal(r.grossTotal, 881667);
  assert.equal(r.net, 857098);
  assert.equal(r.fgts.monthDeposit, 57200); // 8% de saldo + aviso + 13º
  assert.equal(r.fgts.fine, 422880); // 40% de (10.000,00 + 572,00)
});

test('pedido de demissão sem cumprir o aviso desconta 30 dias', () => {
  const r = calculateTermination(
    {
      type: 'resignation',
      salary: 250000,
      admissionDate: '2025-08-10',
      terminationDate: '2026-02-20',
      notice: 'not_served',
    },
    data,
  );
  assert.equal(r.noticeDays, 30);
  assert.equal(r.noticePay, 0);
  assert.equal(r.noticeDeduction, 250000);
  assert.equal(r.salaryBalance, 166667);
  assert.equal(r.thirteenth, 41667);
  assert.equal(r.proportionalVacation, 125000);
  assert.equal(r.proportionalVacationBonus, 41667);
  assert.equal(r.inssSalary, 12569);
  assert.equal(r.inssThirteenth, 3125);
  assert.equal(r.net, 109307);
  assert.equal(r.fgts.fine, 0);
});

test('acordo (CLT 484-A): metade do aviso indenizado e multa de 20%', () => {
  const r = calculateTermination(
    {
      type: 'agreement',
      salary: 500000,
      admissionDate: '2020-01-15',
      terminationDate: '2026-04-30',
      notice: 'indemnified',
      expiredVacation: true,
      fgtsBalance: 2500000,
      dependents: 1,
    },
    data,
  );
  assert.equal(r.noticeDays, 48); // 30 + 3 × 6 anos
  assert.equal(r.noticePaidDays, 24);
  assert.equal(r.noticePay, 400000);
  assert.equal(r.projectedEnd, '2026-06-17');
  assert.equal(r.salaryBalance, 500000); // último dia do mês = 30 dias
  assert.equal(r.thirteenth, 250000);
  assert.equal(r.proportionalVacation, 208333);
  assert.equal(r.proportionalVacationBonus, 69444);
  assert.equal(r.expiredVacationPay, 500000);
  assert.equal(r.expiredVacationBonus, 166667);
  assert.equal(r.inssSalary, 50151);
  assert.equal(r.inssThirteenth, 20069);
  assert.equal(r.irrfSalary + r.irrfThirteenth, 0);
  assert.equal(r.grossTotal, 2094444);
  assert.equal(r.net, 2024224);
  assert.equal(r.fgts.monthDeposit, 92000);
  assert.equal(r.fgts.fineRateBp, 2000);
  assert.equal(r.fgts.fine, 518400);
});

test('justa causa: só saldo de salário e férias vencidas', () => {
  const r = calculateTermination(
    {
      type: 'for_cause',
      salary: 350000,
      admissionDate: '2024-05-02',
      terminationDate: '2026-03-10',
      expiredVacation: true,
    },
    data,
  );
  assert.equal(r.salaryBalance, 116667);
  assert.equal(r.noticeDays, 0);
  assert.equal(r.thirteenth, 0);
  assert.equal(r.proportionalVacation, 0);
  assert.equal(r.expiredVacationPay, 350000);
  assert.equal(r.expiredVacationBonus, 116667);
  assert.equal(r.inssSalary, 8750);
  assert.equal(r.net, 574584);
  assert.equal(r.fgts.fine, 0);
});

test('desconto do aviso maior que o valor a receber deixa o líquido em zero', () => {
  const r = calculateTermination(
    {
      type: 'resignation',
      salary: 300000,
      admissionDate: '2026-06-01',
      terminationDate: '2026-06-05',
      notice: 'not_served',
    },
    data,
  );
  assert.equal(r.salaryBalance, 50000);
  assert.equal(r.net, 0);
});

test('admissão no mesmo mês conta o saldo a partir do dia da admissão', () => {
  const r = calculateTermination(
    {
      type: 'without_cause',
      salary: 300000,
      admissionDate: '2026-06-10',
      terminationDate: '2026-06-20',
      notice: 'worked',
    },
    data,
  );
  assert.equal(r.salaryBalance, 110000); // 11 dias
  assert.equal(r.noticePay, 0);
  assert.equal(r.projectedEnd, '2026-06-20');
});

test('sem saldo de FGTS informado, estima 8% do salário por mês completo', () => {
  const r = calculateTermination(
    {
      type: 'without_cause',
      salary: 300000,
      admissionDate: '2023-03-01',
      terminationDate: '2026-06-15',
      notice: 'indemnified',
    },
    data,
  );
  assert.equal(r.fgts.estimated, true);
  assert.equal(r.fgts.balance, 936000); // 39 meses × 240,00
});

test('adiantamento do 13º já pago é descontado', () => {
  const input = {
    type: 'without_cause',
    salary: 300000,
    admissionDate: '2023-03-01',
    terminationDate: '2026-06-15',
    notice: 'indemnified',
  };
  const plain = calculateTermination(input, data);
  const withAdvance = calculateTermination({ ...input, thirteenthAdvance: 50000 }, data);
  assert.equal(withAdvance.net, plain.net - 50000);
});

test('entradas inválidas', () => {
  const base = {
    type: 'without_cause',
    salary: 300000,
    admissionDate: '2023-03-01',
    terminationDate: '2026-06-15',
    notice: 'indemnified',
  };
  assert.throws(() => calculateTermination({ ...base, terminationDate: '2022-01-01' }, data), field('terminationDate'));
  assert.throws(() => calculateTermination({ ...base, admissionDate: '2026-02-30' }, data), field('admissionDate'));
  assert.throws(() => calculateTermination({ ...base, type: 'other' }, data), field('type'));
  assert.throws(() => calculateTermination({ ...base, notice: 'not_served' }, data), field('notice'));
  assert.throws(() => calculateTermination({ ...base, salary: 0 }, data), field('salary'));
});

test('período aquisitivo completado pela projeção do aviso vira férias integrais', () => {
  const base = { type: 'without_cause', salary: 300000, admissionDate: '2025-07-01', notice: 'indemnified' };
  for (const terminationDate of ['2026-05-30', '2026-05-31', '2026-06-01']) {
    const r = calculateTermination({ ...base, terminationDate }, data);
    const vacation = r.proportionalVacation + r.proportionalVacationBonus + r.completedVacationPay + r.completedVacationBonus;
    assert.equal(vacation, 400000, terminationDate);
  }
});

test('FGTS do mês não incide de novo sobre o 13º já adiantado', () => {
  const input = { type: 'without_cause', salary: 300000, admissionDate: '2023-03-01', terminationDate: '2026-06-15', notice: 'indemnified', fgtsBalance: 1000000 };
  const plain = calculateTermination(input, data);
  const adv = calculateTermination({ ...input, thirteenthAdvance: 150000 }, data);
  assert.equal(adv.fgts.monthDeposit, plain.fgts.monthDeposit - 12000);
});

test('saldo com admissão e desligamento no mesmo fevereiro conta dias reais', () => {
  const base = { type: 'resignation', salary: 300000, notice: 'waived' };
  assert.equal(calculateTermination({ ...base, admissionDate: '2026-02-28', terminationDate: '2026-02-28' }, data).salaryBalance, 10000);
  assert.equal(calculateTermination({ ...base, admissionDate: '2026-02-27', terminationDate: '2026-02-28' }, data).salaryBalance, 20000);
  assert.equal(calculateTermination({ ...base, admissionDate: '2026-02-01', terminationDate: '2026-02-28' }, data).salaryBalance, 300000);
});

test('justa causa no dia em que o período aquisitivo se fecha paga as férias adquiridas', () => {
  const base = { type: 'for_cause', salary: 300000, terminationDate: '2026-06-15' };
  const closed = calculateTermination({ ...base, admissionDate: '2025-06-16' }, data);
  assert.equal(closed.completedVacationPay + closed.completedVacationBonus, 400000);
  const open = calculateTermination({ ...base, admissionDate: '2025-06-17' }, data);
  assert.equal(open.completedVacationPay, 0);
});

test('férias vencidas exigem um período aquisitivo completo antes do desligamento', () => {
  const base = { type: 'without_cause', salary: 300000, terminationDate: '2026-06-15', expiredVacation: true };
  assert.throws(
    () => calculateTermination({ ...base, admissionDate: '2026-01-05' }, data),
    (error) => error.field === 'expiredVacation',
  );
  assert.equal(calculateTermination({ ...base, admissionDate: '2025-06-15' }, data).expiredVacationPay, 300000);
});

test('saldo estimado do FGTS não repete o mês da rescisão', () => {
  const base = { type: 'without_cause', salary: 300000, notice: 'worked' };
  const balance = (admissionDate, terminationDate) =>
    calculateTermination({ ...base, admissionDate, terminationDate }, data).fgts.balance;
  assert.equal(balance('2026-01-01', '2026-03-31'), 48000); // janeiro e fevereiro
  assert.equal(balance('2026-01-16', '2026-03-10'), 36800); // 16 dias de janeiro + fevereiro
  assert.equal(balance('2026-03-02', '2026-03-31'), 0);
});

test('datas fora de 1950 a 2100 são recusadas como erro de digitação', () => {
  const base = { type: 'without_cause', salary: 300000, admissionDate: '2023-03-01', terminationDate: '2026-06-15' };
  assert.throws(() => calculateTermination({ ...base, admissionDate: '0202-03-01' }, data), (e) => e.field === 'admissionDate');
  assert.throws(() => calculateTermination({ ...base, terminationDate: '9999-12-31' }, data), (e) => e.field === 'terminationDate');
});
