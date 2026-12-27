import { availableYears, getYearData } from './data/index.js';
import { InputError } from './core/errors.js';
import { formatBRL, parseBRL } from './core/money.js';
import { calculateNetSalary } from './core/salary.js';
import { calculateVacation } from './core/vacation.js';
import { calculateThirteenth } from './core/thirteenth.js';
import { TERMINATION_TYPES, calculateTermination } from './core/termination.js';
import { readMoney, readInt, readDate, readCheckbox } from './ui/forms.js';
import { tabFromHash } from './ui/tabs.js';
import {
  esc,
  formatDateBR,
  renderError,
  renderSalary,
  renderVacation,
  renderThirteenth,
  renderTermination,
  renderSources,
} from './ui/render.js';

const DEBOUNCE_MS = 250;
const NOTICE_LABELS = {
  indemnified: 'Indenizado',
  worked: 'Trabalhado',
  not_served: 'Não cumprido (será descontado)',
  waived: 'Dispensado pela empresa',
};
const TYPE_LABELS = {
  without_cause: 'Dispensa sem justa causa',
  resignation: 'Pedido de demissão',
  agreement: 'Acordo (CLT, art. 484-A)',
  for_cause: 'Dispensa por justa causa',
};

/** Reúne os erros de leitura de todos os campos, para mostrá-los de uma vez. */
class InputErrors extends Error {
  constructor(errors) {
    super(errors[0].message);
    this.errors = errors;
  }
}

function collect(build) {
  const errors = [];
  const attempt = (read) => {
    try {
      return read();
    } catch (error) {
      if (!(error instanceof InputError)) throw error;
      errors.push(error);
      return undefined;
    }
  };
  const value = build(attempt);
  if (errors.length > 0) throw new InputErrors(errors);
  return value;
}

const TABS = {
  salario: {
    example: { grossSalary: '4.500,00', dependents: '1', alimony: '0,00', otherDeductions: '270,00' },
    read: (form) =>
      collect((t) => ({
        grossSalary: t(() => readMoney(form, 'grossSalary', { required: true })),
        dependents: t(() => readInt(form, 'dependents', { max: 20, label: 'Os dependentes', emptyValue: 0 })),
        alimony: t(() => readMoney(form, 'alimony')),
        otherDeductions: t(() => readMoney(form, 'otherDeductions')),
      })),
    calculate: calculateNetSalary,
    render: (result) => renderSalary(result),
  },
  ferias: {
    example: {
      salary: '3.800,00',
      averageExtras: '0,00',
      vacationDays: '20',
      soldDays: '10',
      advanceThirteenth: false,
      dependents: '1',
    },
    read: (form) =>
      collect((t) => ({
        salary: t(() => readMoney(form, 'salary', { required: true })),
        averageExtras: t(() => readMoney(form, 'averageExtras')),
        vacationDays: t(() => readInt(form, 'vacationDays', { min: 5, max: 30, label: 'Os dias de férias' })),
        soldDays: t(() => readInt(form, 'soldDays', { min: 0, max: 10, label: 'Os dias vendidos', emptyValue: 0 })),
        advanceThirteenth: readCheckbox(form, 'advanceThirteenth'),
        dependents: t(() => readInt(form, 'dependents', { max: 20, label: 'Os dependentes', emptyValue: 0 })),
      })),
    calculate: calculateVacation,
    render: (result) => renderVacation(result),
  },
  'decimo-terceiro': {
    example: { salary: '4.200,00', averageExtras: '0,00', months: '12', dependents: '0' },
    read: (form) =>
      collect((t) => ({
        salary: t(() => readMoney(form, 'salary', { required: true })),
        averageExtras: t(() => readMoney(form, 'averageExtras')),
        months: t(() => readInt(form, 'months', { min: 1, max: 12, label: 'Os meses trabalhados' })),
        dependents: t(() => readInt(form, 'dependents', { max: 20, label: 'Os dependentes', emptyValue: 0 })),
      })),
    calculate: calculateThirteenth,
    render: (result) => renderThirteenth(result),
  },
  rescisao: {
    example: {
      type: 'without_cause',
      salary: '3.000,00',
      admissionDate: '2023-03-01',
      terminationDate: '2026-06-15',
      notice: 'indemnified',
      expiredVacation: false,
      fgtsBalance: '10.000,00',
      thirteenthAdvance: '',
      dependents: '0',
    },
    read: (form) =>
      collect((t) => ({
        type: form.elements.type.value,
        salary: t(() => readMoney(form, 'salary', { required: true })),
        admissionDate: t(() => readDate(form, 'admissionDate', 'A data de admissão')),
        terminationDate: t(() => readDate(form, 'terminationDate', 'A data de desligamento')),
        notice: form.elements.notice.value || undefined,
        expiredVacation: readCheckbox(form, 'expiredVacation'),
        fgtsBalance: t(() => readMoney(form, 'fgtsBalance', { emptyValue: null })),
        thirteenthAdvance: t(() => readMoney(form, 'thirteenthAdvance')),
        dependents: t(() => readInt(form, 'dependents', { max: 20, label: 'Os dependentes', emptyValue: 0 })),
      })),
    calculate: calculateTermination,
    render: (result, input) => renderTermination(result, input, yearData.year),
  },
};

const tabIds = Object.keys(TABS);
const $ = (selector, root = document) => root.querySelector(selector);

let yearData = getYearData(availableYears[0]);
const timers = new Map();
const openMemos = new Map();

// ---------- erros junto dos campos ----------

function clearErrors(form) {
  for (const input of form.querySelectorAll('[aria-invalid]')) {
    input.removeAttribute('aria-invalid');
    const hint = document.getElementById(`${input.id}-hint`);
    if (hint) input.setAttribute('aria-describedby', hint.id);
    else input.removeAttribute('aria-describedby');
  }
  for (const message of form.querySelectorAll('.error')) {
    message.hidden = true;
    message.textContent = '';
  }
}

/** @returns {HTMLElement|null} o campo marcado, se existir no formulário */
function showFieldError(form, error) {
  const input = form.elements[error.field];
  const message = input ? document.getElementById(`${input.id}-error`) : null;
  if (!input || !message) return null;
  message.textContent = error.message;
  message.hidden = false;
  input.setAttribute('aria-invalid', 'true');
  const hint = document.getElementById(`${input.id}-hint`);
  input.setAttribute('aria-describedby', [hint?.id, message.id].filter(Boolean).join(' '));
  return input;
}

// ---------- resumo para impressão ----------

function summaryHtml(form) {
  const rows = [['Ano das tabelas', String(yearData.year)]];
  for (const field of form.querySelectorAll('.field')) {
    if (field.hidden) continue;
    const label = field.querySelector('label')?.textContent.replace(/\s+/g, ' ').trim();
    const control = field.querySelector('input, select');
    if (!label || !control) continue;
    let value;
    if (control.type === 'checkbox') value = control.checked ? 'Sim' : 'Não';
    else if (control.tagName === 'SELECT') value = control.selectedOptions[0]?.text ?? '';
    else if (control.type === 'date') value = control.value ? formatDateBR(control.value) : '';
    else if ('money' in control.dataset) value = control.value ? formatBRL(parseBRL(control.value) ?? 0) : '';
    else value = control.value;
    rows.push([label, value || 'não informado']);
  }
  const items = rows.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('');
  return `<h3>Dados informados</h3><dl>${items}</dl>`;
}

// ---------- cálculo ----------

/** Lê em voz alta só o total (ou o erro) da aba aberta, e não a tabela inteira a cada tecla. */
function announce(id, text) {
  if (document.getElementById(`painel-${id}`).hidden) return;
  const status = document.getElementById('aviso-leitor');
  if (status.textContent !== text) status.textContent = text;
}

/** @returns {HTMLElement|null} primeiro campo com erro, se houver */
function run(id) {
  const form = document.getElementById(`f-${id}`);
  const output = document.getElementById(`r-${id}`);
  const summary = $('[data-summary]', form.closest('.layout'));
  const tab = TABS[id];
  clearTimeout(timers.get(id));
  timers.delete(id);
  clearErrors(form);
  // Com erro na tela não há memórias: vale o estado de antes dele.
  const memos = [...output.querySelectorAll('details.memo')];
  if (memos.length > 0) openMemos.set(id, memos.map((item) => item.open));
  try {
    const input = tab.read(form);
    const result = tab.calculate(input, yearData);
    // Recalcular troca o HTML: mantém abertas as memórias que a pessoa já abriu.
    output.innerHTML = tab.render(result, input);
    output.querySelectorAll('details.memo').forEach((item, index) => {
      item.open = openMemos.get(id)?.[index] ?? false;
    });
    announce(id, $('.net', output).innerText.replace(/\s+/g, ' '));
    summary.innerHTML = summaryHtml(form);
    return null;
  } catch (error) {
    const errors = error instanceof InputErrors ? error.errors : error instanceof InputError ? [error] : null;
    if (!errors) throw error;
    const marked = errors.map((item) => showFieldError(form, item)).filter(Boolean);
    output.innerHTML = renderError(
      marked.length > 0
        ? 'Corrija os campos destacados para ver o resultado.'
        : errors[0].message,
    );
    summary.innerHTML = '';
    announce(id, output.textContent);
    return marked[0] ?? null;
  }
}

function runAll() {
  for (const id of tabIds) run(id);
}

function schedule(id) {
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(() => run(id), DEBOUNCE_MS));
}

/** Calcula já o que ainda esperava a pausa na digitação. */
function flushScheduled() {
  for (const [id, timer] of timers) {
    clearTimeout(timer);
    run(id);
  }
}

// ---------- formulários ----------

function setFieldValue(form, name, value) {
  const control = form.elements[name];
  if (!control) return;
  if (control.type === 'checkbox') control.checked = Boolean(value);
  else control.value = value;
}

function refreshNoticeOptions(form, preferred) {
  const type = form.elements.type.value;
  const options = TERMINATION_TYPES[type] ?? [];
  const select = form.elements.notice;
  const previous = preferred ?? select.value;
  select.replaceChildren(
    ...options.map((value) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = NOTICE_LABELS[value];
      return option;
    }),
  );
  if (options.includes(previous)) select.value = previous;
  $('#r-notice-field').hidden = options.length === 0;
}

function loadExample(id) {
  const form = document.getElementById(`f-${id}`);
  const { example } = TABS[id];
  setFieldValue(form, 'type', example.type);
  if (id === 'rescisao') refreshNoticeOptions(form, example.notice);
  for (const [name, value] of Object.entries(example)) {
    if (name !== 'type' && name !== 'notice') setFieldValue(form, name, value);
  }
  run(id);
}

function setupForms() {
  const typeSelect = document.getElementById('f-rescisao').elements.type;
  typeSelect.replaceChildren(
    ...Object.keys(TERMINATION_TYPES).map((value) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = TYPE_LABELS[value];
      return option;
    }),
  );

  for (const id of tabIds) {
    const form = document.getElementById(`f-${id}`);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      run(id)?.focus();
    });
    form.addEventListener('input', () => schedule(id));
    form.addEventListener('change', () => schedule(id));
    form.addEventListener('focusout', (event) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || !('money' in input.dataset)) return;
      const cents = parseBRL(input.value);
      if (cents !== null) input.value = formatBRL(cents).replace(/^R\$\s/, '');
    });
    $('[data-example]', form).addEventListener('click', () => loadExample(id));
  }

  const termination = document.getElementById('f-rescisao');
  termination.elements.type.addEventListener('change', () => refreshNoticeOptions(termination));
  loadAllExamples();
}

function loadAllExamples() {
  for (const id of tabIds) loadExample(id);
}

// ---------- abas ----------

function activateTab(id, { focus = false, updateHash = true } = {}) {
  // O aviso do leitor de tela é da aba que estava aberta.
  document.getElementById('aviso-leitor').textContent = '';
  for (const tabId of tabIds) {
    const selected = tabId === id;
    const tab = document.getElementById(`aba-${tabId}`);
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(`painel-${tabId}`).hidden = !selected;
    if (selected && focus) tab.focus();
    // Em telas estreitas a lista de abas rola: traz a aba ativa para dentro, sem mexer na página.
    if (selected) {
      const list = tab.parentElement;
      list.scrollLeft = tab.offsetLeft - list.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
    }
  }
  if (updateHash && location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`);
}

function setupTabs() {
  const list = $('[role="tablist"]');
  list.addEventListener('click', (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) activateTab(tab.id.replace('aba-', ''));
  });
  list.addEventListener('keydown', (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (!tab) return;
    const index = tabIds.indexOf(tab.id.replace('aba-', ''));
    const targets = {
      ArrowRight: (index + 1) % tabIds.length,
      ArrowLeft: (index - 1 + tabIds.length) % tabIds.length,
      Home: 0,
      End: tabIds.length - 1,
    };
    if (!(event.key in targets)) return;
    event.preventDefault();
    activateTab(tabIds[targets[event.key]], { focus: true });
  });
  window.addEventListener('hashchange', () => {
    // Outras âncoras, como a de "Pular para o conteúdo", não trocam de aba.
    const id = tabFromHash(location.hash, tabIds);
    if (id) activateTab(id, { updateHash: false });
  });
  activateTab(tabFromHash(location.hash, tabIds) ?? tabIds[0], { updateHash: false });
}

// ---------- ano, tema, impressão ----------

function setupYear() {
  const select = document.getElementById('ano');
  select.replaceChildren(
    ...availableYears.map((year) => {
      const option = document.createElement('option');
      option.value = String(year);
      option.textContent = String(year);
      return option;
    }),
  );
  select.value = String(yearData.year);
  const apply = () => {
    yearData = getYearData(select.value);
    document.getElementById('titulo').textContent = `Calculadora CLT ${yearData.year}`;
    document.getElementById('fontes').innerHTML = renderSources(yearData);
    runAll();
  };
  select.addEventListener('change', apply);
  apply();
}

function setupTheme() {
  document.getElementById('tema').addEventListener('click', () => {
    const root = document.documentElement;
    const current = root.dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = current === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      /* sem armazenamento: vale só nesta visita */
    }
  });
}

function setupPrint() {
  document.getElementById('imprimir').addEventListener('click', () => window.print());
  let closed = [];
  window.addEventListener('beforeprint', () => {
    flushScheduled();
    closed = [...document.querySelectorAll('details.memo:not([open])')];
    for (const item of closed) item.open = true;
  });
  window.addEventListener('afterprint', () => {
    for (const item of closed) item.open = false;
    closed = [];
  });
}

setupForms();
setupYear();
setupTabs();
setupTheme();
setupPrint();
