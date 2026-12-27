import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const TABS = ['salario', 'ferias', 'decimo-terceiro', 'rescisao'];
const EXPECTED = {
  salario: 'R$ 3.798,49',
  ferias: 'R$ 4.772,73',
  'decimo-terceiro': 'R$ 3.807,40',
  rescisao: 'R$ 8.570,98',
};
const net = (page, id) => page.locator(`#r-${id} .net-value`);

// Letra larga: a fonte do sistema muda de um aparelho para outro, e a tela tem de caber em todas.
const WIDE_FONT = '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }';

let problems;
test.beforeEach(({ page }) => {
  problems = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
});
test.afterEach(() => expect(problems).toEqual([]));

test('os exemplos abrem com os mesmos valores em todos os navegadores', async ({ page }) => {
  await page.goto('/');
  const values = {};
  for (const id of TABS) {
    await page.locator(`#aba-${id}`).click();
    values[id] = (await net(page, id).innerText()).replace(/\s/g, ' ');
  }
  expect(values).toEqual(EXPECTED);
});
test('digitar recalcula sozinho e sair do campo formata o valor', async ({ page }) => {
  await page.goto('/');
  const before = await net(page, 'salario').innerText();
  await page.locator('#s-grossSalary').fill('3500,5');
  await expect(net(page, 'salario')).not.toHaveText(before);
  await page.locator('#s-dependents').focus();
  await expect(page.locator('#s-grossSalary')).toHaveValue('3.500,50');
});

test('recarregar a página deixa campos e resultado de acordo', async ({ page }) => {
  await page.goto('/#rescisao');
  await page.locator('#r-type').selectOption('resignation');
  await page.locator('#r-salary').fill('9.000,00');
  await page.locator('#r-notice').selectOption('not_served');
  await expect(page.locator('#r-rescisao')).toContainText('Aviso prévio não cumprido');
  await page.reload();
  await page.waitForTimeout(400);
  const read = () => page.locator('#r-rescisao').innerText();
  const shown = await read();
  await page.locator('#f-rescisao button[type=submit]').click();
  expect(await read()).toBe(shown);
});

test('voltar pelo histórico mantém campos e resultado de acordo', async ({ page }) => {
  await page.goto('/#rescisao');
  await page.locator('#r-type').selectOption('for_cause');
  await page.locator('#r-salary').fill('9.000,00');
  await expect(page.locator('#r-rescisao')).toContainText('justa causa');
  await page.goto('/favicon.svg');
  await page.goBack();
  await page.waitForTimeout(400);
  const type = await page.locator('#r-type').inputValue();
  const read = () => page.locator('#r-rescisao').innerText();
  const shown = await read();
  await expect(page.locator('#r-notice-field')).toBeVisible({ visible: type !== 'for_cause' });
  await page.locator('#f-rescisao button[type=submit]').click();
  expect(await read()).toBe(shown);
});

test('as setas, Home e End trocam de aba', async ({ page }) => {
  await page.goto('/');
  await page.locator('#aba-salario').focus();
  for (const [key, id] of [['ArrowRight', 'ferias'], ['End', 'rescisao'], ['ArrowRight', 'salario'], ['ArrowLeft', 'rescisao'], ['Home', 'salario']]) {
    await page.keyboard.press(key);
    await expect(page.locator(`#aba-${id}`)).toBeFocused();
    await expect(page.locator(`#painel-${id}`)).toBeVisible();
    await expect(page.locator('[role=tabpanel]:visible')).toHaveCount(1);
  }
});

test('endereços com hash desconhecido não escondem as abas', async ({ page }) => {
  for (const [hash, id] of [['#rescisao', 'rescisao'], ['#constructor', 'salario'], ['#x', 'salario']]) {
    await page.goto('about:blank');
    await page.goto(`/${hash}`);
    await expect(page.locator(`#painel-${id}`)).toBeVisible();
  }
});

test('pular para o conteúdo leva o foco e mantém a aba', async ({ page }) => {
  await page.goto('/#ferias');
  await page.locator('.skip-link').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#conteudo')).toBeFocused();
  await expect(page.locator('#painel-ferias')).toBeVisible();
});

test('a aba aberta por link aparece inteira na lista', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/#rescisao');
  await expect(page.locator('#aba-rescisao')).toBeInViewport({ ratio: 0.99 }); // inclui o traço que marca a aba ativa
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

for (const width of [320, 375, 768, 1024]) {
  test(`as tabelas da memória cabem inteiras em ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const [id, field] of [['salario', 'grossSalary'], ['ferias', 'salary'], ['decimo-terceiro', 'salary']]) {
      await page.goto('about:blank');
      await page.goto(`/#${id}`);
      await page.locator(`#f-${id} [name=${field}]`).fill('99.999,99');
      await page.locator(`#f-${id} button[type=submit]`).click();
      await page.addStyleTag({ content: WIDE_FONT });
      for (const summary of await page.locator(`#r-${id} summary`).all()) await summary.click();
      const excess = await page.locator(`#r-${id} .memo-body`).evaluateAll((items) => items.map((item) => item.scrollWidth - item.clientWidth));
      expect(excess, id).toEqual([0, 0]);
    }
  });
}

test('com a letra em 200% a página não passa da largura do celular', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const id of TABS) {
    await page.goto('about:blank');
    await page.goto(`/#${id}`);
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), id).toBe(0);
  }
});

test('valores perto de um milhão cabem em 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const [id, field] of [['salario', 'grossSalary'], ['ferias', 'salary'], ['decimo-terceiro', 'salary'], ['rescisao', 'salary']]) {
    await page.goto('about:blank');
    await page.goto(`/#${id}`);
    await page.locator(`#f-${id} [name=${field}]`).fill('999.999,99');
    await page.locator(`#f-${id} button[type=submit]`).click();
    await page.addStyleTag({ content: WIDE_FONT });
    for (const summary of await page.locator(`#r-${id} summary`).all()) await summary.click();
    const excess = await page.evaluate((panel) => {
      const inside = [...document.querySelectorAll(`#r-${panel} td, #r-${panel} .net-value`)];
      const edge = document.getElementById(`r-${panel}`).getBoundingClientRect().right;
      return Math.round(Math.max(...inside.map((item) => item.getBoundingClientRect().right)) - edge);
    }, id);
    expect(excess, id).toBeLessThanOrEqual(0);
  }
});

test('a memória de cálculo continua aberta depois de um erro e de recalcular', async ({ page }) => {
  await page.goto('/');
  const memo = page.locator('#r-salario details.memo').first();
  await memo.locator('summary').click();
  await expect(memo).toHaveAttribute('open', '');
  await page.locator('#s-grossSalary').fill('abc');
  await expect(memo).toHaveCount(0);
  await page.locator('#s-grossSalary').fill('5.000,00');
  await expect(memo).toHaveAttribute('open', '');
});

test('os erros aparecem todos juntos e o foco vai ao primeiro', async ({ page }) => {
  await page.goto('/#rescisao');
  await page.locator('#r-salary').fill('');
  await page.locator('#r-admissionDate').fill('');
  await page.locator('#r-dependents').fill('99');
  await page.locator('#f-rescisao button[type=submit]').click();
  await expect(page.locator('#r-salary')).toBeFocused();
  for (const id of ['r-salary', 'r-admissionDate', 'r-dependents']) {
    const message = await page.locator(`#${id}-error`).innerText();
    expect(message).not.toBe('');
    await expect(page.locator(`#${id}`)).toHaveAccessibleDescription(new RegExp(message.replace(/[.()]/g, '\\$&')));
    await expect(page.locator(`#${id}`)).toHaveAttribute('aria-invalid', 'true');
  }
});

test('número inválido digitado em Dependentes dá erro, e não zero', async ({ page }) => {
  await page.goto('/');
  for (const text of ['1.5', '-1', '1e1']) {
    await page.locator('#s-dependents').fill('');
    await page.locator('#s-dependents').pressSequentially(text);
    await page.locator('#f-salario button[type=submit]').click();
    await expect(page.locator('#s-dependents-error'), text).toBeVisible();
  }
});

test('o leitor de tela recebe só o total da aba aberta', async ({ page }) => {
  await page.goto('/');
  const status = page.getByRole('status');
  await page.locator('#s-grossSalary').fill('5.000,00');
  await expect(status).toHaveText(/^Salário líquido R\$\s[\d.,]+$/);
  await page.locator('#s-grossSalary').fill('abc');
  await expect(status).toHaveText('Corrija os campos destacados para ver o resultado.');
  await page.locator('#aba-ferias').click();
  await expect(status, 'o aviso da outra aba não fica para trás').toHaveText('');
  await page.locator('#f-ferias button[type=submit]').click();
  await expect(status).toHaveText(/^Férias líquidas R\$/);
});

test('imprimir usa o que está digitado, abre as memórias e depois fecha', async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => {
      window.dispatchEvent(new Event('beforeprint'));
      window.printed = {
        text: document.querySelector('#r-salario').textContent,
        summary: document.querySelector('#painel-salario [data-summary]').textContent,
        open: document.querySelectorAll('#r-salario details[open]').length,
      };
      window.dispatchEvent(new Event('afterprint'));
    };
  });
  await page.goto('/');
  await page.locator('#s-grossSalary').fill('5000');
  await page.evaluate(() => document.getElementById('imprimir').click());
  const printed = await page.evaluate(() => window.printed);
  expect(printed.open).toBe(2);
  expect(printed.summary).toContain('5.000,00');
  expect(printed.text).toMatch(/Salário bruto\s*R\$\s5\.000,00/);
  await expect(page.locator('#r-salario details[open]')).toHaveCount(0);
});

test('o tema escolhido vale depois de recarregar', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Alternar tema' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

for (const scheme of ['light', 'dark']) {
  test(`sem falhas de acessibilidade nas quatro abas (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/');
    for (const id of TABS) {
      await page.locator(`#aba-${id}`).click();
      for (const summary of await page.locator(`#r-${id} summary`).all()) await summary.click();
      await page.locator(`#f-${id} [name=dependents]`).fill('99');
      await expect(page.locator(`#f-${id} .error:visible`)).toHaveCount(1);
      const invalid = await new AxeBuilder({ page }).analyze();
      await page.locator(`#f-${id} [name=dependents]`).fill('1');
      await expect(net(page, id)).toBeVisible();
      const valid = await new AxeBuilder({ page }).analyze();
      expect([...invalid.violations, ...valid.violations].map((v) => [id, v.id, v.nodes.map((n) => n.target.join(' '))])).toEqual([]);
    }
  });
}
