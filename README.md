# Calculadora CLT 2026

[![CI e deploy](https://github.com/Ryzn404/calculadora-clt/actions/workflows/ci.yml/badge.svg)](https://github.com/Ryzn404/calculadora-clt/actions/workflows/ci.yml)
· [English version](README.en.md)

Salário líquido, férias, 13º e rescisão com as regras de 2026 conferidas em fonte oficial, incluindo a redução do Imposto de Renda da Lei 15.270/2025, que zerou o IR de quem ganha até R$ 5.000.

**Use agora: https://ryzn404.github.io/calculadora-clt/**

> Estimativa: não substitui o cálculo do RH ou do contador.

![Calculadora no desktop](docs/screenshots/desktop.png)

<img src="docs/screenshots/mobile.png" alt="Calculadora no celular" width="320">

## O problema

Quem trabalha com carteira assinada (ou cuida do RH de uma empresa pequena) quer saber quanto vai cair na conta: no mês, nas férias, no 13º ou na saída da empresa. Muitas calculadoras online ainda usam as tabelas de 2025, não aplicam a redução do IR que vale desde janeiro de 2026 e não mostram a conta, então ninguém consegue conferir.

Aqui cada resultado vem com a memória de cálculo: o INSS faixa a faixa, a escolha entre deduções legais e desconto simplificado, o imposto pela tabela, a redução da Lei 15.270 e as notas que explicam cada verba. O rodapé lista as fontes oficiais, com a data em que cada regra passou a valer.

## O que calcula

| Calculadora | O que entra | O que sai |
|---|---|---|
| Salário líquido | salário, dependentes, pensão alimentícia, outros descontos | INSS progressivo, IRRF com a redução de 2026, líquido e FGTS do mês |
| Férias | salário, média de adicionais, dias de gozo, dias vendidos, adiantamento do 13º | férias + 1/3, abono pecuniário + 1/3 (isentos), INSS e IR em separado |
| 13º salário | salário, média de adicionais, meses trabalhados | 1ª parcela sem descontos, 2ª parcela com INSS e IR exclusivo na fonte |
| Rescisão | tipo (sem justa causa, pedido de demissão, acordo, justa causa), datas, aviso, férias vencidas, saldo do FGTS | aviso proporcional com projeção, saldo de salário, 13º e férias proporcionais, férias vencidas, tributos, depósito e multa do FGTS |

## Como rodar

Precisa só do Node 22 ou mais novo, sem instalar dependências:

```bash
git clone https://github.com/Ryzn404/calculadora-clt.git
cd calculadora-clt
npm start            # abre em http://localhost:8080
```

Testes: `npm test` (usa o `node --test`, sem dependências). Lint: `npm install` e depois `npm run lint`.

Testes no navegador: `npx playwright install chromium firefox webkit` (uma vez) e depois `npm run test:e2e`. Cobrem Chromium, Firefox, WebKit (motor do Safari) e um perfil de iPhone, com checagem de acessibilidade pelo axe.

## Arquitetura

```mermaid
flowchart LR
  subgraph Navegador
    HTML[index.html + styles.css] --> APP[js/app.js<br>abas, tema, ano]
    APP --> TABS[js/ui/tabs.js<br>aba pelo endereço]
    APP --> FORMS[js/ui/forms.js<br>lê e valida campos]
    APP --> RENDER[js/ui/render.js<br>memória de cálculo]
  end
  subgraph Núcleo["Núcleo puro (sem DOM, testado com node --test)"]
    SAL[salary.js] --> INSS[inss.js]
    SAL --> IRRF[irrf.js]
    VAC[vacation.js] --> INSS & IRRF
    THI[thirteenth.js] --> INSS & IRRF
    TER[termination.js] --> THI & DATES[dates.js]
    MONEY[money.js<br>centavos e BigInt]
  end
  DATA[(data/2026.js<br>tabelas + fonte + vigência)] --> Núcleo
  APP --> Núcleo
  CI[GitHub Actions<br>lint + testes + navegadores] --> PAGES[GitHub Pages<br>publica src/]
```

O núcleo recebe e devolve centavos inteiros. A interface só lê o formulário, chama o núcleo e desenha o resultado. As tabelas de cada ano ficam em `src/js/data/<ano>.js`; para 2027 basta criar `2027.js` e registrar o ano em `src/js/data/index.js`.

## Regras de 2026 e fontes oficiais

| Regra | Valor usado | Fonte |
|---|---|---|
| INSS do empregado (desde 01/01/2026) | até R$ 1.621,00: 7,5% · até R$ 2.902,84: 9% · até R$ 4.354,27: 12% · até R$ 8.475,55: 14%, progressivo; teto de R$ 988,09 | [INSS, tabela de contribuição mensal](https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal) (Portaria Interministerial MPS/MF nº 13/2026) |
| IRRF mensal (desde 05/2025, mantida em 2026) | até R$ 2.428,80: isento · 7,5% − 182,16 · 15% − 394,16 · 22,5% − 675,49 · acima de R$ 4.664,68: 27,5% − 908,73 | [Receita Federal, Tributação de 2026](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026) |
| Dependente e desconto simplificado | R$ 189,59 por dependente; desconto simplificado de R$ 607,20 quando for mais vantajoso, também no 13º e nas férias | Receita Federal; [IN RFB 1.500/2014](https://normasinternet2.receita.fazenda.gov.br/#/consulta/externa/57670), arts. 13 §8º e 29 §5º |
| Redução do IR (desde 01/2026) | renda até R$ 5.000,00: até R$ 312,89 (zera o imposto) · de R$ 5.000,01 a R$ 7.350,00: R$ 978,62 − 0,133145 × renda · acima: nenhuma. Usa o rendimento bruto, não a base; limitada ao imposto; vale para o 13º | [Lei 15.270/2025](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15270.htm), art. 3º-A da Lei 9.250/1995; [exemplos da Receita](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/exemplos-de-aplicacao-da-lei-15-270-2025) |
| Aviso prévio | 30 dias + 3 por ano completo, até 90 | [Lei 12.506/2011](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2011/lei/l12506.htm) |
| Férias | 1/3 a mais; venda de até 1/3 dos dias; proporcionais de 1/12 por mês ou fração acima de 14 dias | [Constituição, art. 7º XVII](https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm); [CLT](https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452.htm), arts. 130, 143, 146 e 147 |
| 13º salário | 1/12 por mês com 15 dias ou mais; 1ª parcela até 30/11, 2ª até 20/12 | [Lei 4.090/1962](https://www.planalto.gov.br/ccivil_03/leis/l4090.htm), [Lei 4.749/1965](https://www.planalto.gov.br/ccivil_03/leis/l4749.htm) |
| FGTS | depósito de 8%; multa de 40% na dispensa sem justa causa | [Lei 8.036/1990](https://www.planalto.gov.br/ccivil_03/leis/l8036consol.htm), arts. 15 e 18 |
| Rescisão por acordo | metade do aviso indenizado e multa de 20% | [CLT, art. 484-A](https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452.htm) |

Os testes em `test/irrf.test.js` reproduzem os cinco exemplos publicados pela Receita Federal para a Lei 15.270/2025. Os casos de salário, férias, 13º e rescisão foram conferidos à mão, e as contas estão nos comentários dos testes.

## Interpretações adotadas

Onde a lei deixa margem, a calculadora segue a leitura abaixo:

1. **Redução do IR nas férias.** As férias são tributadas em separado dos outros rendimentos do mês (IN RFB 1.500/2014, art. 29). A redução da Lei 15.270 é aplicada nesse cálculo separado, com férias + 1/3 como rendimento tributável. Algumas folhas podem somar todos os rendimentos do mês para enquadrar a faixa da redução.
2. **Arredondamento.** Cada parcela (INSS, imposto da tabela, redução) é calculada de forma exata, em frações de centavo, e arredondada uma única vez para o centavo mais próximo, com o meio centavo indo para cima. Exemplo: a redução para R$ 7.000,00 dá R$ 46,605, que vira R$ 46,61.
3. **INSS das férias.** Calculado sobre férias + 1/3, como se fossem a única remuneração do mês. Na folha real, o INSS sai sobre tudo o que foi pago no mês.
4. **1ª parcela do 13º.** Metade do 13º calculado para os meses informados.
5. **Aviso prévio proporcional.** São 3 dias por ano completo; com 1 ano de casa são 33 dias (Nota Técnica 184/2012 do MTE). A proporcionalidade vale só a favor do empregado: no pedido de demissão o aviso é sempre de 30 dias ([TRT-3](https://portal.trt3.jus.br/internet/conheca-o-trt/comunicacao/noticias-juridicas/importadas-2013-2014/proporcionalidade-do-aviso-previo-so-se-aplica-a-empregados-01-03-2013-06-00-acs)).
6. **Aviso trabalhado.** A calculadora considera que o período inteiro foi trabalhado, sem indenizar nem projetar dias extras.
7. **Projeção do aviso.** O aviso indenizado conta como tempo de serviço (CLT, art. 487 §1º) e aumenta os avos de 13º e de férias. No acordo, só a metade do aviso é paga, mas o período inteiro é projetado, porque o art. 484-A reduz o valor do aviso e não o tempo de serviço.
8. **Saldo de salário.** Mês comercial de 30 dias; desligamento no último dia do mês conta 30 dias. Admissão no mesmo mês conta os dias corridos.
9. **Datas de fim de mês.** Um período iniciado em 31/01 ou 29/02 vence no dia seguinte quando o mês final não tem esse dia (Código Civil, art. 132 §3º).
10. **13º na rescisão.** Os avos vão até o fim do aviso projetado, mesmo que caia no ano seguinte, e são tributados juntos.
11. **Tributos na rescisão.** Aviso prévio indenizado e férias indenizadas + 1/3 ficam sem INSS e sem IR (Lei 7.713/1988, art. 6º V; IN RFB 1.500/2014, art. 62). O saldo de salário segue a tabela mensal, e o 13º tem INSS e IR calculados em separado.
12. **FGTS.** O depósito do mês incide sobre saldo de salário, aviso indenizado e 13º, mas não sobre férias indenizadas. A multa incide sobre o saldo informado mais esse depósito. Sem saldo informado, a calculadora estima 8% do salário da admissão até o mês anterior ao desligamento, sem juros, correção, 13º ou férias. A parte do 13º já adiantada não entra no depósito do mês, porque o FGTS dela foi depositado quando foi paga.
13. **Aviso não cumprido.** No pedido de demissão, o desconto de 30 dias não altera a base do INSS e do IR, e o líquido nunca fica negativo.
14. **Período de férias completado.** Se o período aquisitivo se fecha no último dia trabalhado ou dentro da projeção do aviso, as férias integrais + 1/3 entram automaticamente (CLT, arts. 146 e 487 §1º). A opção "férias vencidas" serve só para um período anterior ainda não gozado.

## Decisões e trade-offs

- **HTML, CSS e JavaScript puro, sem build.** O site abre em qualquer navegador e o deploy é publicar a pasta `src/`. Em troca, não há tipagem estática: os módulos usam JSDoc.
- **Centavos inteiros e BigInt.** Nenhum valor passa por ponto flutuante: as alíquotas são pontos-base (7,5% = 750) e as multiplicações são feitas em BigInt, com um único arredondamento.
- **Núcleo separado da interface.** As fórmulas são funções puras, testadas com `node --test` sem navegador e sem dependências. A interface não sabe nada de imposto.
- **Dados como módulo JavaScript, um arquivo por ano.** Permite comentários ao lado de cada valor e funciona em navegadores sem suporte a `import ... with { type: 'json' }`. Os testes fixam os valores e conferem a continuidade das parcelas a deduzir.
- **Exemplos oficiais viram testes.** Se alguém mexer na fórmula do IR, os exemplos da Receita quebram.
- **Dependências só de desenvolvimento.** ESLint, Playwright e axe rodam no CI; o site e os testes de cálculo não dependem de nada.

## Próximos passos

- Férias em dobro (CLT, art. 137) e faltas que reduzem os dias de férias na rescisão (art. 130).
- Contrato de experiência e por prazo determinado (arts. 479 e 480), culpa recíproca.
- Opção de indenizar os dias de aviso acima de 30 quando o aviso for trabalhado.
- Pensão alimentícia em percentual do líquido e nas férias e 13º.
- Tabelas de 2027 assim que forem publicadas.

## Licença

[MIT](LICENSE)
