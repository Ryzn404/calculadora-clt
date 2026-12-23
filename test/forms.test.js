import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readMoney, readInt, readDate, readCheckbox } from '../src/js/ui/forms.js';
import { InputError } from '../src/js/core/errors.js';

const fake = (fields) => ({
  elements: Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, { value, checked: false }])),
});

function assertInputError(fn, field) {
  assert.throws(fn, (error) => error instanceof InputError && error.field === field);
}

test('readMoney: valor válido vira centavos', () => {
  assert.equal(readMoney(fake({ salary: '3.500,00' }), 'salary', { required: true }), 350000);
  assert.equal(readMoney(fake({ salary: ' R$ 1.621 ' }), 'salary'), 162100);
});

test('readMoney: vazio opcional devolve emptyValue', () => {
  assert.equal(readMoney(fake({ alimony: '' }), 'alimony'), 0);
  assert.equal(readMoney(fake({ fgtsBalance: '  ' }), 'fgtsBalance', { emptyValue: null }), null);
});

test('readMoney: vazio obrigatório lança InputError com o campo', () => {
  assertInputError(() => readMoney(fake({ salary: '' }), 'salary', { required: true }), 'salary');
  assert.throws(() => readMoney(fake({ salary: '' }), 'salary', { required: true }), /3\.500,00/);
});

test('readMoney: inválido ou negativo lança InputError', () => {
  assertInputError(() => readMoney(fake({ salary: 'abc' }), 'salary'), 'salary');
  assertInputError(() => readMoney(fake({ salary: '-10' }), 'salary'), 'salary');
});

test('readInt: aceita inteiros no intervalo', () => {
  assert.equal(readInt(fake({ months: '12' }), 'months', { min: 1, max: 12 }), 12);
  assert.equal(readInt(fake({ dependents: '0' }), 'dependents'), 0);
});

test('readInt: fora do intervalo, vazio ou não inteiro lança InputError', () => {
  assertInputError(() => readInt(fake({ months: '13' }), 'months', { min: 1, max: 12, label: 'Os meses' }), 'months');
  assertInputError(() => readInt(fake({ months: '0' }), 'months', { min: 1, max: 12 }), 'months');
  assertInputError(() => readInt(fake({ months: '' }), 'months', { min: 1 }), 'months');
  assertInputError(() => readInt(fake({ months: '2,5' }), 'months', { min: 1 }), 'months');
  assert.throws(() => readInt(fake({ months: '13' }), 'months', { min: 1, max: 12, label: 'Os meses' }), /Os meses.*1 a 12/);
});

test('readDate: data válida', () => {
  assert.equal(readDate(fake({ admissionDate: '2023-03-01' }), 'admissionDate', 'A admissão'), '2023-03-01');
});

test('readDate: vazia ou inexistente lança InputError', () => {
  assertInputError(() => readDate(fake({ admissionDate: '' }), 'admissionDate', 'A admissão'), 'admissionDate');
  assertInputError(() => readDate(fake({ admissionDate: '2023-02-30' }), 'admissionDate'), 'admissionDate');
});

test('readCheckbox: lê checked e ignora campo ausente', () => {
  const form = { elements: { advanceThirteenth: { value: 'on', checked: true } } };
  assert.equal(readCheckbox(form, 'advanceThirteenth'), true);
  assert.equal(readCheckbox(form, 'outro'), false);
});

test('readMoney: valor acima do limite lança InputError', () => {
  assert.equal(readMoney(fake({ salary: '100.000.000,00' }), 'salary'), 10_000_000_000);
  assertInputError(() => readMoney(fake({ salary: '100.000.000,01' }), 'salary'), 'salary');
});

test('readInt: vazio usa emptyValue, mas texto que o navegador recusou é erro', () => {
  assert.equal(readInt(fake({ dependents: '' }), 'dependents', { emptyValue: 0 }), 0);
  const refused = { elements: { dependents: { value: '', validity: { badInput: true } } } };
  assertInputError(() => readInt(refused, 'dependents', { emptyValue: 0 }), 'dependents');
});

test('readInt: a mensagem concorda com o rótulo', () => {
  assert.throws(() => readInt(fake({ m: '' }), 'm', { label: 'Os meses' }), /Os meses precisam ser/);
  assert.throws(() => readInt(fake({ m: '' }), 'm', { label: 'O número' }), /O número precisa ser/);
});
