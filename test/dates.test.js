import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseDate,
  formatISO,
  addDays,
  addMonths,
  addYears,
  completeYears,
  completeMonths,
  thirteenthAvos,
  vacationAvos,
} from '../src/js/core/dates.js';

const d = (iso) => parseDate(iso);

test('parseDate aceita só datas ISO que existem', () => {
  assert.equal(formatISO(d('2026-06-15')), '2026-06-15');
  assert.equal(parseDate('2026-02-30'), null);
  assert.equal(parseDate('15/06/2026'), null);
  assert.equal(parseDate(''), null);
  assert.equal(parseDate(undefined), null);
});

test('addDays atravessa meses e anos', () => {
  assert.equal(formatISO(addDays(d('2026-06-15'), 39)), '2026-07-24');
  assert.equal(formatISO(addDays(d('2026-12-10'), 39)), '2027-01-18');
});

test('mês sem o dia correspondente vence no dia seguinte (Código Civil, art. 132 §3º)', () => {
  assert.equal(formatISO(addMonths(d('2026-01-31'), 1)), '2026-03-01');
  assert.equal(formatISO(addMonths(d('2026-01-15'), 1)), '2026-02-15');
  assert.equal(formatISO(addYears(d('2024-02-29'), 1)), '2025-03-01');
  assert.equal(formatISO(addYears(d('2024-02-29'), 4)), '2028-02-29');
});

test('completeYears conta anos de serviço completos', () => {
  assert.equal(completeYears(d('2023-03-01'), d('2026-02-28')), 3);
  assert.equal(completeYears(d('2023-03-01'), d('2026-02-27')), 2);
  assert.equal(completeYears(d('2024-02-29'), d('2025-02-28')), 1);
  assert.equal(completeYears(d('2026-01-10'), d('2026-01-10')), 0);
});

test('completeMonths conta meses completos', () => {
  assert.equal(completeMonths(d('2023-03-01'), d('2026-06-15')), 39);
  assert.equal(completeMonths(d('2026-01-31'), d('2026-02-28')), 1);
});

test('thirteenthAvos conta meses do ano com 15 dias ou mais', () => {
  assert.equal(thirteenthAvos(d('2025-08-10'), d('2026-02-20'), 2026), 2);
  assert.equal(thirteenthAvos(d('2026-03-17'), d('2026-03-31'), 2026), 1); // 15 dias
  assert.equal(thirteenthAvos(d('2026-03-18'), d('2026-03-31'), 2026), 0); // 14 dias
  assert.equal(thirteenthAvos(d('2020-01-01'), d('2026-07-24'), 2026), 7);
});

test('thirteenthAvos inclui meses do ano seguinte quando a projeção do aviso atravessa o ano', () => {
  assert.equal(thirteenthAvos(d('2020-01-01'), d('2027-01-18'), 2026), 13);
});

test('vacationAvos conta meses do período aquisitivo em curso, fração de 15 dias conta', () => {
  assert.equal(vacationAvos(d('2023-03-01'), d('2026-07-24')), 5);
  assert.equal(vacationAvos(d('2025-08-10'), d('2026-02-20')), 6);
  assert.equal(vacationAvos(d('2025-03-01'), d('2026-02-20')), 12);
  assert.equal(vacationAvos(d('2025-03-01'), d('2026-02-28')), 0); // período fechou: vira férias vencidas
  assert.equal(vacationAvos(d('2026-06-01'), d('2026-06-05')), 0);
});
