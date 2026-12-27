# Calculadora CLT 2026 (Brazilian payroll calculator)

[![CI e deploy](https://github.com/Ryzn404/calculadora-clt/actions/workflows/ci.yml/badge.svg)](https://github.com/Ryzn404/calculadora-clt/actions/workflows/ci.yml)
· [Versão em português](README.md)

Net salary, vacation pay, 13th salary and severance for Brazilian employees under the CLT, using the 2026 rules checked against official sources, including the income tax reduction from Law 15,270/2025, which brought income tax to zero for monthly incomes up to R$ 5,000.

**Live site: https://ryzn404.github.io/calculadora-clt/** (interface in Portuguese)

> An estimate: it does not replace the calculation made by HR or an accountant.

![Desktop view](docs/screenshots/desktop.png)

<img src="docs/screenshots/mobile.png" alt="Mobile view" width="320">

## The problem

Employees (and HR in small companies) want to know how much will actually be paid: each month, on vacation, in the 13th salary or when leaving the company. Many online calculators still use the 2025 tables, ignore the income tax reduction in force since January 2026 and never show the math, so nobody can check them.

Every result here comes with the full working: social security (INSS) bracket by bracket, the choice between itemized deductions and the simplified deduction, the tax from the table, the Law 15,270 reduction and notes explaining each item. The footer lists the official sources and the date each rule took effect.

## What it calculates

| Calculator | Inputs | Outputs |
|---|---|---|
| Net salary | gross salary, dependents, alimony, other deductions | progressive INSS, withholding tax with the 2026 reduction, net pay, monthly FGTS deposit |
| Vacation | salary, average extras, vacation days, days sold, 13th salary advance | vacation pay + 1/3, sold days + 1/3 (tax-free), INSS and tax computed separately |
| 13th salary | salary, average extras, months worked | 1st installment with no deductions, 2nd installment with INSS and final withholding tax |
| Severance | type (dismissal without cause, resignation, mutual agreement, dismissal for cause), dates, notice, unused vacation, FGTS balance | proportional notice and its projection, salary balance, proportional 13th and vacation, unused vacation, taxes, FGTS deposit and fine |

## Running it

Only Node 22 or newer is needed, with nothing to install:

```bash
git clone https://github.com/Ryzn404/calculadora-clt.git
cd calculadora-clt
npm start            # serves http://localhost:8080
```

Tests: `npm test` (Node's built-in `node --test`, no dependencies). Lint: `npm install`, then `npm run lint`.

Browser tests: `npx playwright install chromium firefox webkit` (once), then `npm run test:e2e`. They cover Chromium, Firefox, WebKit (Safari's engine) and an iPhone profile, with axe accessibility checks.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    HTML[index.html + styles.css] --> APP[js/app.js<br>tabs, theme, year]
    APP --> TABS[js/ui/tabs.js<br>tab from the URL]
    APP --> FORMS[js/ui/forms.js<br>reads and validates fields]
    APP --> RENDER[js/ui/render.js<br>calculation breakdown]
  end
  subgraph Core["Pure core (no DOM, tested with node --test)"]
    SAL[salary.js] --> INSS[inss.js]
    SAL --> IRRF[irrf.js]
    VAC[vacation.js] --> INSS & IRRF
    THI[thirteenth.js] --> INSS & IRRF
    TER[termination.js] --> THI & DATES[dates.js]
    MONEY[money.js<br>integer cents and BigInt]
  end
  DATA[(data/2026.js<br>tables + source + effective date)] --> Core
  APP --> Core
  CI[GitHub Actions<br>lint + tests + browsers] --> PAGES[GitHub Pages<br>publishes src/]
```

The core takes and returns integer cents. The interface only reads the form, calls the core and renders the result. Each year's tables live in `src/js/data/<year>.js`; adding 2027 means creating `2027.js` and registering it in `src/js/data/index.js`.

## 2026 rules and official sources

| Rule | Value used | Source |
|---|---|---|
| Employee INSS (since 2026-01-01) | up to R$ 1,621.00: 7.5% · up to R$ 2,902.84: 9% · up to R$ 4,354.27: 12% · up to R$ 8,475.55: 14%, progressive; cap R$ 988.09 | [INSS contribution table](https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal) (Interministerial Ordinance MPS/MF 13/2026) |
| Monthly withholding tax (since 2025-05, kept in 2026) | up to R$ 2,428.80: exempt · 7.5% − 182.16 · 15% − 394.16 · 22.5% − 675.49 · above R$ 4,664.68: 27.5% − 908.73 | [Receita Federal, 2026 tables](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026) |
| Dependents and simplified deduction | R$ 189.59 per dependent; simplified deduction of R$ 607.20 when it is better, also for the 13th salary and vacation | Receita Federal; [IN RFB 1,500/2014](https://normasinternet2.receita.fazenda.gov.br/#/consulta/externa/57670), arts. 13 §8 and 29 §5 |
| Tax reduction (since 2026-01) | income up to R$ 5,000.00: up to R$ 312.89 (tax becomes zero) · R$ 5,000.01 to R$ 7,350.00: R$ 978.62 − 0.133145 × income · above: none. Based on gross taxable income, not the tax base; capped at the tax; also applies to the 13th salary | [Law 15,270/2025](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15270.htm); [Receita examples](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/exemplos-de-aplicacao-da-lei-15-270-2025) |
| Notice period | 30 days + 3 per full year of service, up to 90 | [Law 12,506/2011](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2011/lei/l12506.htm) |
| Vacation | one third extra; up to 1/3 of the days may be sold; 1/12 per month or fraction over 14 days | [Constitution, art. 7 XVII](https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm); [CLT](https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452.htm), arts. 130, 143, 146, 147 |
| 13th salary | 1/12 per month with 15 days or more; 1st installment by Nov 30, 2nd by Dec 20 | [Law 4,090/1962](https://www.planalto.gov.br/ccivil_03/leis/l4090.htm), [Law 4,749/1965](https://www.planalto.gov.br/ccivil_03/leis/l4749.htm) |
| FGTS | 8% deposit; 40% fine on dismissal without cause | [Law 8,036/1990](https://www.planalto.gov.br/ccivil_03/leis/l8036consol.htm), arts. 15 and 18 |
| Mutual agreement | half of the paid notice and a 20% fine | [CLT, art. 484-A](https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452.htm) |

`test/irrf.test.js` reproduces the five examples published by Receita Federal for Law 15,270/2025. The salary, vacation, 13th salary and severance cases were worked out by hand, with the math in the test comments.

## Interpretations

Where the law leaves room, the calculator follows these readings (details in the [Portuguese README](README.md#interpretações-adotadas)):

1. Vacation pay is taxed separately from other income of the month (IN RFB 1,500/2014, art. 29), and the 2026 reduction is applied to that separate calculation, using vacation + 1/3 as the taxable income.
2. Each amount (INSS, table tax, reduction) is computed exactly and rounded once, half a cent up (e.g. a R$ 46.605 reduction becomes R$ 46.61).
3. INSS on vacation is computed on vacation + 1/3 as if it were the month's only pay.
4. The 13th salary 1st installment is half of the 13th salary computed for the months entered.
5. Proportional notice adds 3 days per full year (33 days after one year) and only benefits the employee: on resignation the notice is always 30 days.
6. A worked notice is assumed to be worked in full, with no extra days paid or projected.
7. Paid notice counts as service time (CLT art. 487 §1) and adds to the 13th salary and vacation fractions; in a mutual agreement only half of it is paid, but the whole period is projected.
8. Salary balance uses a 30-day commercial month; when admission is in the same month, calendar days are counted.
9. Periods starting on Jan 31 or Feb 29 end on the next day when the final month lacks that day (Civil Code art. 132 §3).
10. In severance, 13th salary fractions run to the projected end date, even into the next year, and are taxed together.
11. Paid notice and paid unused vacation + 1/3 have no INSS and no income tax; the salary balance uses the monthly table and the 13th salary is taxed separately.
12. The FGTS deposit applies to salary balance, paid notice and 13th salary (not to paid vacation); the fine applies to the balance entered plus that deposit. Without a balance, it estimates 8% of the salary from admission to the month before termination, with no interest. The part of the 13th salary already advanced is left out of the month's deposit, since its FGTS was deposited when it was paid.
13. On resignation without serving notice, the 30-day deduction does not change the INSS or tax base, and net pay never goes below zero.
14. If an accrual period closes on the last day worked or within the projected notice, full vacation + 1/3 is added automatically (CLT arts. 146 and 487 §1); the "overdue vacation" option is only for an earlier period not yet taken.

## Decisions and trade-offs

- **Plain HTML, CSS and JavaScript, no build step.** It runs in any browser and deploying means publishing `src/`. The cost is no static typing; modules use JSDoc.
- **Integer cents and BigInt.** No amount goes through floating point: rates are basis points (7.5% = 750) and products are computed in BigInt with a single rounding.
- **Core separated from the UI.** Formulas are pure functions tested with `node --test`, with no browser and no dependencies.
- **One JavaScript data module per year.** Allows comments next to each value and works in browsers without JSON module support. Tests pin the values and check that the bracket deductions keep the tax continuous.
- **Official examples as tests.** Changing the tax formula breaks the Receita Federal examples.
- **Development dependencies only.** ESLint, Playwright and axe run in CI; the site and the calculation tests depend on nothing.

## Next steps

- Double vacation pay (CLT art. 137) and absences reducing vacation days on severance (art. 130).
- Fixed-term and trial contracts (arts. 479 and 480), shared fault.
- Option to pay notice days above 30 when the notice is worked.
- Alimony as a percentage of net pay, and on vacation and 13th salary.
- 2027 tables once published.

## License

[MIT](LICENSE)
