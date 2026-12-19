# Calculadora CLT — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Site estático com quatro calculadoras trabalhistas (salário líquido, férias, 13º e rescisão) com as regras de 2026 conferidas em fonte oficial, publicado no GitHub Pages.

**Architecture:** Núcleo de cálculo em funções puras (ES modules, sem DOM) que recebem e devolvem centavos inteiros; as tabelas de cada ano ficam em `src/js/data/<ano>.js`, cada valor com fonte e vigência. A interface (HTML/CSS/JS puro) só lê formulários, chama o núcleo e desenha a memória de cálculo. Sem etapa de build: a pasta `src/` é publicada como está.

**Tech Stack:** HTML5, CSS3, JavaScript (ES2022, módulos nativos), `node --test` (Node 26), ESLint só no lint, GitHub Actions + GitHub Pages.

**Spec:** `C:\Claude\projetos\portfolio\_planejamento\2026-12-19-portfolio-design.md` (seções "Padrões comuns" e "Bônus — Calculadora CLT").

## Global Constraints

- Dinheiro sempre em centavos inteiros (`number` inteiro seguro); multiplicação por alíquota com arredondamento único, meio centavo para cima, via `BigInt`.
- Identificadores em inglês; interface e mensagens em pt-BR; `README.md` (pt-BR) com link para `README.en.md`.
- Tabelas num arquivo por ano (`src/js/data/2026.js`); acrescentar 2027 = criar `2027.js` e uma linha em `src/js/data/index.js`.
- Cada tabela traz `validFrom` (AAAA-MM-DD) e `source: { label, url }` de fonte oficial (gov.br, planalto.gov.br, Receita, TST).
- Aviso visível: "Estimativa: não substitui o cálculo do RH ou do contador."
- Sem framework, sem build; testes sem dependências (`node --test`); responsivo, modo escuro, versão para impressão, acessível (labels, foco visível, contraste).
- Demo nunca vazia: formulários abrem preenchidos com dados fictícios e resultado visível; botão "Carregar exemplo".
- Conventional Commits terminando em `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; push ao fim de cada etapa.

## Valores oficiais conferidos (2026)

| Item | Valor | Fonte |
|---|---|---|
| INSS empregado (desde 01/01/2026) | até 1.621,00: 7,5% · até 2.902,84: 9% · até 4.354,27: 12% · até 8.475,55: 14% (progressivo) | gov.br/inss "Tabela de contribuição mensal" (Portaria Interministerial MPS/MF nº 13/2026) |
| IRRF mensal (desde 05/2025, mantida em 2026) | até 2.428,80: 0 · até 2.826,65: 7,5% − 182,16 · até 3.751,05: 15% − 394,16 · até 4.664,68: 22,5% − 675,49 · acima: 27,5% − 908,73 | Receita "Tributação de 2026" (Lei 15.191/2025) |
| Dependente / desconto simplificado | 189,59 / 607,20 (usa o mais vantajoso) | idem; IN RFB 1.500/2014 arts. 13 §8º e 29 §5º |
| Redução Lei 15.270/2025 (desde 01/2026) | renda ≤ 5.000,00: até 312,89 (zera o imposto) · 5.000,01–7.350,00: 978,62 − 0,133145 × renda · acima: 0; limitada ao imposto; usa o rendimento bruto tributável; vale para o 13º | planalto.gov.br L15270 art. 3º-A; Receita "Exemplos de aplicação" |
| Aviso prévio | 30 dias + 3 por ano completo, máx. 90; proporcional só a favor do empregado | Lei 12.506/2011; NT 184/2012 MTE |
| Férias | 1/3 (CF art. 7º XVII); abono = até 1/3 dos dias (CLT 143); proporcional 1/12 por mês ou fração > 14 dias (CLT 146-147) | planalto.gov.br |
| 13º | 1/12 por mês com ≥ 15 dias (Lei 4.090/1962); 1ª parcela sem descontos até 30/11, 2ª até 20/12 (Lei 4.749/1965) | planalto.gov.br |
| FGTS | depósito 8% (Lei 8.036 art. 15); multa 40% (art. 18 §1º); acordo: metade do aviso indenizado e 20% de multa (CLT 484-A) | planalto.gov.br |

## Review Focus

1. Valor digitado no formato brasileiro ("3.500,00", "R$ 3.500", "3500,5") ou vazio/negativo/texto: tem que virar centavos certos ou mostrar erro no campo, nunca `NaN`.
2. Datas de rescisão: desligamento antes da admissão, fim de mês (31, fevereiro, 29/02) e projeção do aviso cruzando o ano devem dar avos corretos.
3. Salário acima do teto do INSS: contribuição para no teto (R$ 988,09) e o IR continua certo.
4. Faixa de transição da redução (R$ 5.000,01 a R$ 7.350,00) e casos com meio centavo: arredondamento único e documentado.
5. Pedido de demissão com aviso não cumprido em que o desconto passa o valor a receber: líquido não fica negativo.

---

## Arquivos

```
src/index.html              página única com as 4 abas
src/css/styles.css          tema claro/escuro, responsivo, @media print
src/js/app.js               abas, tema, ano, liga formulários ao núcleo
src/js/ui/forms.js          lê/valida campos (puro, testável)
src/js/ui/render.js         monta tabelas de resultado
src/js/core/money.js        roundDiv, applyRateBp, parseBRL, formatBRL
src/js/core/errors.js       InputError(field, message)
src/js/core/dates.js        datas UTC, anos completos, avos
src/js/core/inss.js         calculateInss
src/js/core/irrf.js         calculateIrrf (com redução Lei 15.270)
src/js/core/salary.js       calculateNetSalary
src/js/core/vacation.js     calculateVacation
src/js/core/thirteenth.js   calculateThirteenth, thirteenthTaxes
src/js/core/termination.js  calculateTermination
src/js/data/2026.js         tabelas 2026 com fonte e vigência
src/js/data/index.js        getYearData(year), availableYears
test/*.test.js              um arquivo por módulo
scripts/serve.js            servidor estático sem dependências (npm start)
.github/workflows/ci.yml    lint + testes; deploy no Pages em push na main
```

### Task 1: Estrutura, utilitários de dinheiro e dados de 2026

**Files:** Create `package.json` (`"type": "module"`, scripts `test: node --test`, `lint: eslint .`, `start: node scripts/serve.js`), `LICENSE` (MIT), `.gitignore`, `.editorconfig`, `eslint.config.js`, `scripts/serve.js`, `src/js/core/money.js`, `src/js/core/errors.js`, `src/js/data/2026.js`, `src/js/data/index.js`; Test `test/money.test.js`, `test/data.test.js`.

**Interfaces (Produces):**
- `roundDiv(numerator: number|bigint, denominator: number|bigint): number` — divisão inteira com arredondamento meio-para-cima (simétrico para negativos).
- `applyRateBp(cents: number, rateBp: number): number` — `roundDiv(cents * rateBp, 10000)`; 7,5% = 750 bp.
- `parseBRL(text: string): number | null` — "3.500,00"→350000, "3500,5"→350050, "R$ 1.621"→162100, "3500.50"→350050, ""/"abc"/"-1"→null.
- `formatBRL(cents: number): string` — 350000→"R$ 3.500,00", -1234→"-R$ 12,34".
- `class InputError extends Error { field: string }`.
- `getYearData(year: number)` (lança `InputError('year', …)` se não existir), `availableYears: number[]`.
- Formato de `2026.js`: `inss { validFrom, source, brackets: [{ upTo, rateBp }] }`, `irrf { validFrom, source, brackets: [{ upTo|null, rateBp, deduction }], dependentDeduction, simplifiedDeduction, reduction { validFrom, source, fullUpTo, maxReduction, partialUpTo, constant, factorNumerator, factorDenominator } }`, `fgts { depositRateBp: 800, fineRateBp: 4000, agreementFineRateBp: 2000, source }`, `notice { baseDays: 30, daysPerYear: 3, maxDays: 90, source }`, `vacation { bonusFraction: 1/3 via divisor 3, maxSoldDivisor: 3, minDays: 5, fractionDays: 15, source }`, `thirteenth { fractionDays: 15, source }`.

- [ ] Testes de `roundDiv` (5/2→3, 7/2→4, 1/3→0, 2/3→1, -5/2→-3, BigInt grande), `parseBRL`/`formatBRL` com os valores acima, e `data.test.js`: toda tabela tem `validFrom` ISO e `source.url` https em domínio oficial; faixas do INSS e IRRF em ordem crescente; `getYearData(1999)` lança.
- [ ] Rodar `node --test` → falha; implementar; rodar → passa; `npx eslint .` limpo.
- [ ] Commits: `chore: estrutura inicial do projeto`, `feat: utilitários de dinheiro em centavos`, `feat: tabelas oficiais de 2026 com fonte e vigência`.

### Task 2: INSS progressivo

**Interfaces (Produces):** `calculateInss(grossCents: number, inssTable) → { total: number, capped: boolean, brackets: Array<{ from: number, upTo: number, rateBp: number, taxable: number, amount: number }> }` — soma exata de `taxable × rateBp` em todas as faixas e um único `roundDiv(…, 10000)`; `amount` por faixa arredondado e a última faixa com valor absorve a diferença para a soma bater com `total`.

- [ ] Testes (conferidos à mão): 1.621,00→121,58 · 3.000,00→248,60 · 5.000,00→501,51 · 8.475,55→988,09 · 10.000,00→988,09 (`capped: true`) · 0→0 · soma de `brackets[].amount` = `total`.
- [ ] Falha → implementar `src/js/core/inss.js` → passa → `feat: cálculo progressivo do INSS 2026`.

### Task 3: IRRF com redução da Lei 15.270/2025

**Interfaces (Produces):** `calculateIrrf({ taxableIncome, inss = 0, dependents = 0, alimony = 0 }, irrfTable) → { legalDeductions, simplifiedDeduction, method: 'legal'|'simplified', deduction, base, rateBp, bracketDeduction, tableTax, reduction, tax }`. Simplificado só quando maior que as deduções legais. Redução calculada sobre `taxableIncome` (bruto), não sobre a base: até `fullUpTo` → `min(tableTax, maxReduction)`; até `partialUpTo` → `roundDiv(constant × 10⁶ − 133145 × renda, 10⁶)`; limitada a `tableTax`.

- [ ] Testes com os exemplos oficiais da Receita (INSS informado como dedução, como no site): 3.036,00/257,73→0 · 4.000,00/373,41→tabela 114,76, redução 114,76, imposto 0 · 5.000,00/509,60→312,89→0 · 6.000,00/649,60→base 5.350,40, tabela 562,63, redução 179,75, imposto 382,88 · 7.607,20/0→simplificado, tabela 1.016,27, redução 0 · notícia Receita 6.000,00/0→tabela 574,29, imposto 394,54 · 4.500,00/0→tabela 200,39→0. Extras: 2 dependentes + pensão 500 sobre 6.000/641,51→base 4.479,31, imposto 152,60 · 7.000,00/781,51→redução 46,61 (meio centavo, arredondamento único) · dependentes negativos → `InputError`.
- [ ] Falha → implementar `src/js/core/irrf.js` → passa → `feat: IRRF 2026 com redução da Lei 15.270/2025`.

### Task 4: Salário líquido

**Interfaces:** Consumes `calculateInss`, `calculateIrrf`. Produces `calculateNetSalary({ grossSalary, dependents = 0, alimony = 0, otherDeductions = 0 }, yearData) → { gross, inss, irrf, alimony, otherDeductions, totalDeductions, net, fgts }` (`fgts` = 8%, informativo).

- [ ] Testes: 3.000,00→INSS 248,60, IR 0, líquido 2.751,40 · 5.000,00→501,51, 0, 4.498,49 · 6.000,00→641,51, IR 385,10, 4.973,39 · 6.000,00 + 2 dep + pensão 500→IR 152,60, líquido 4.705,89 · 10.000,00 + 1 dep→988,09, IR 1.517,41, 7.494,50 · salário 0 ou nulo → `InputError('grossSalary')`.
- [ ] Falha → implementar → passa → `feat: calculadora de salário líquido`.

### Task 5: Férias e 13º

**Interfaces:** Produces `calculateVacation({ salary, averageExtras = 0, vacationDays = 30, soldDays = 0, advanceThirteenth = false, dependents = 0 }, yearData) → { vacationPay, vacationBonus, soldPay, soldBonus, thirteenthAdvance, grossTotal, inss, irrf, net }` — INSS e IR só sobre férias + 1/3, IR em separado (IN 1.500 art. 29), abono e 1/3 do abono isentos; `calculateThirteenth({ salary, averageExtras = 0, months = 12, dependents = 0 }, yearData) → { gross, firstInstallment, inss, irrf, secondInstallment, totalNet, fgts }` e `thirteenthTaxes(grossCents, dependents, yearData) → { inss, irrf }`.

- [ ] Testes férias: 3.000/30 dias→férias 3.000,00, 1/3 1.000,00, INSS 368,60, IR 0, líquido 3.631,40 · 6.000/20 dias + 10 vendidos→férias 4.000,00, 1/3 1.333,33, abono 2.000,00, 1/3 abono 666,67, INSS 548,18, IR 122,45, líquido 7.329,37 · adiantamento do 13º = metade de salário + médias · vendidos > 10, gozo < 5 ou soma > 30 → `InputError`.
- [ ] Testes 13º: 4.000/12→1ª 2.000,00, INSS 368,60, IR 0, 2ª 1.631,40 · 8.000/12 + 1 dep→INSS 921,51, IR 985,72, 2ª 2.092,77 · 3.000/7 meses→bruto 1.750,00, 1ª 875,00, INSS 133,19, 2ª 741,81 · meses fora de 1–12 → `InputError`.
- [ ] Falha → implementar → passa → commits `feat: calculadora de férias` e `feat: calculadora de 13º salário`.

### Task 6: Datas e rescisão

**Interfaces:** Produces em `dates.js`: `parseDate(iso) → Date UTC | null`, `addDays`, `addMonths` (limita ao fim do mês), `addYears`, `completeYears(start, end)` (k máximo com `addYears(start,k) ≤ end+1 dia`), `thirteenthAvos(year, start, end)` (meses do ano com ≥ 15 dias no período), `vacationAvos(admission, end)` (meses desde o último aniversário da admissão, fração ≥ 15 dias conta). Em `termination.js`: `calculateTermination({ type: 'without_cause'|'resignation'|'agreement'|'for_cause', salary, admissionDate, terminationDate, notice: 'indemnified'|'worked'|'not_served'|'waived', expiredVacation: boolean, fgtsBalance: number|null, dependents = 0 }, yearData) → { noticeDays, noticePaidDays, projectedEnd, thirteenthAvos, vacationAvos, salaryBalance, noticePay, thirteenth, proportionalVacation, proportionalVacationBonus, expiredVacationPay, expiredVacationBonus, noticeDeduction, inssSalary, irrfSalary, inssThirteenth, irrfThirteenth, grossTotal, deductionsTotal, net, fgts: { balance, estimated, monthDeposit, fineRateBp, fine } }`.

Regras: saldo = salário/30 × dia do desligamento (31 vira 30; último dia do mês = 30). Aviso sem justa causa = 30 + 3 × anos completos (máx. 90); acordo paga metade se indenizado; projeção (CLT 487 §1º) do período inteiro quando indenizado; pedido de demissão = 30 dias fixos, "não cumprido" desconta 30 dias (CLT 487 §2º); justa causa sem aviso, sem 13º e sem férias proporcionais (Súmula 171 TST). IR/INSS: saldo pela tabela mensal; 13º em separado; férias indenizadas e aviso indenizado sem INSS e sem IR. FGTS do mês = 8% de (saldo + aviso indenizado + 13º); multa 40% (sem justa causa) ou 20% (acordo) sobre (saldo FGTS + depósito do mês); saldo vazio = estimativa 8% × salário × meses de contrato. Líquido nunca negativo.

- [ ] Testes de datas: `completeYears(2023-03-01, 2026-02-28)`=3 · `addMonths(2026-01-31, 1)`=2026-02-28 · `thirteenthAvos(2026, 2025-08-10, 2026-02-20)`=2 · `vacationAvos(2023-03-01, 2026-07-24)`=5 · admissão em 29/02 · fim antes do início → `InputError`.
- [ ] Testes de rescisão (conferidos à mão): sem justa causa, 3.000, 2023-03-01→2026-06-15, indenizado, FGTS 10.000 → aviso 39 dias 3.900,00, saldo 1.500,00, 13º 7/12 1.750,00, férias 5/12 1.250,00 + 416,67, INSS 112,50 + 133,19, líquido 8.570,98, depósito 572,00, multa 4.228,80 · pedido, 2.500, 2025-08-10→2026-02-20, não cumprido → saldo 1.666,67, 13º 416,67, férias 1.250,00 + 416,67, desconto 2.500,00, INSS 125,69 + 31,25, líquido 1.093,07 · acordo, 5.000, 2020-01-15→2026-04-30, indenizado, vencidas, 1 dep, FGTS 25.000 → aviso 48 dias (24 pagos) 4.000,00, saldo 5.000,00, 13º 6/12 2.500,00, férias 5/12 2.083,33 + 694,44, vencidas 5.000,00 + 1.666,67, INSS 501,51 + 200,69, IR 0, líquido 20.242,24, depósito 920,00, multa 5.184,00 · justa causa, 3.500, 2024-05-02→2026-03-10, vencidas → saldo 1.166,67, vencidas 3.500,00 + 1.166,67, INSS 87,50, líquido 5.745,84 · desconto maior que o bruto → líquido 0.
- [ ] Falha → implementar → passa → commits `feat: utilitários de datas e avos` e `feat: calculadora de rescisão`.

### Task 7: Interface

**Interfaces:** Consumes todas as funções do núcleo. Produces `readMoney(form, name, { required })`, `readInt(form, name, { min, max })`, `readDate(form, name)` em `src/js/ui/forms.js` (devolvem valor ou lançam `InputError(name, msg)`), testados em `test/forms.test.js` com um objeto `{ elements: { name: { value } } }` falso.

- [ ] `index.html`: cabeçalho (título, seletor de ano, alternar tema, imprimir), faixa de aviso, abas acessíveis (`role="tablist"`, setas do teclado, hash `#ferias`), um `<form>` por calculadora com `<label>` em cada campo, botão "Carregar exemplo", resultado em `aria-live="polite"`, rodapé com fontes geradas do arquivo de dados.
- [ ] `styles.css`: variáveis de cor claro/escuro (`prefers-color-scheme` + `data-theme`), contraste AA, `:focus-visible`, grade que vira uma coluna < 720 px, `@media print` sem navegação.
- [ ] Recalcula ao digitar (debounce) e ao enviar; erro aparece junto ao campo (`aria-invalid`, `aria-describedby`).
- [ ] Verificar no navegador embutido (desktop e 375 px), claro/escuro, impressão; `node --test` e lint verdes → `feat: interface das calculadoras`.

### Task 8: Publicação e documentação

- [ ] `gh repo create calculadora-clt --public --source . --remote origin --description "…"`, topics, push.
- [ ] `.github/workflows/ci.yml`: job `test` (Node 24 e 26: `npm ci`, `npm run lint`, `npm test`); job `deploy` (só push na main, `needs: test`) com `configure-pages`, `upload-pages-artifact` (`path: src`), `deploy-pages`. Ativar Pages com `build_type=workflow`. Conferir run verde e site no ar → `ci: testes e deploy no GitHub Pages`.
- [ ] `README.md` (pt-BR) e `README.en.md`: problema, link do site, prints desktop e celular (navegador embutido), como rodar em 3 comandos, Mermaid da arquitetura, fontes oficiais, interpretações adotadas, decisões e trade-offs, próximos passos → `docs: README em português e inglês`.
