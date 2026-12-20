// Tabelas e parâmetros usados nas calculadoras em 2026.
// Valores em centavos; alíquotas em pontos-base (1% = 100 bp).
// Cada bloco traz a data em que passou a valer (validFrom) e a fonte oficial.
// Conferido em 19/12/2026 nas páginas indicadas.

const CLT = 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452.htm';

export default {
  year: 2026,

  inss: {
    validFrom: '2026-01-01',
    source: {
      label: 'INSS — Tabela de contribuição mensal (Portaria Interministerial MPS/MF nº 13/2026)',
      url: 'https://www.gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal',
    },
    // Alíquotas progressivas: cada faixa incide só sobre a parte do salário dentro dela.
    brackets: [
      { upTo: 162100, rateBp: 750 },
      { upTo: 290284, rateBp: 900 },
      { upTo: 435427, rateBp: 1200 },
      { upTo: 847555, rateBp: 1400 },
    ],
  },

  irrf: {
    // Tabela da MP 1.294/2025 (convertida na Lei 15.191/2025), mantida em 2026.
    validFrom: '2025-05-01',
    source: {
      label: 'Receita Federal — Tributação de 2026 (tabela mensal, Lei nº 15.191/2025)',
      url: 'https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026',
    },
    brackets: [
      { upTo: 242880, rateBp: 0, deduction: 0 },
      { upTo: 282665, rateBp: 750, deduction: 18216 },
      { upTo: 375105, rateBp: 1500, deduction: 39416 },
      { upTo: 466468, rateBp: 2250, deduction: 67549 },
      { upTo: null, rateBp: 2750, deduction: 90873 },
    ],
    dependentDeduction: 18959,
    simplifiedDeduction: 60720,
    simplified: {
      validFrom: '2023-05-01',
      source: {
        label: 'IN RFB nº 1.500/2014, arts. 13 §8º e 29 §5º (desconto simplificado também no 13º e nas férias)',
        url: 'https://normasinternet2.receita.fazenda.gov.br/#/consulta/externa/57670',
      },
    },
    reduction: {
      validFrom: '2026-01-01',
      source: {
        label: 'Lei nº 15.270/2025 — art. 3º-A da Lei nº 9.250/1995 (redução do IR mensal, inclusive no 13º)',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15270.htm',
      },
      examples: {
        label: 'Receita Federal — Exemplos de aplicação da Lei 15.270/2025',
        url: 'https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/exemplos-de-aplicacao-da-lei-15-270-2025',
      },
      // Até fullUpTo: redução de até maxReduction (zera o imposto).
      // Até partialUpTo: constant − 0,133145 × rendimentos tributáveis (bruto, não a base).
      fullUpTo: 500000,
      maxReduction: 31289,
      partialUpTo: 735000,
      constant: 97862,
      factorNumerator: 133145,
      factorDenominator: 1000000,
    },
  },

  fgts: {
    validFrom: '1990-05-14',
    source: {
      label: 'Lei nº 8.036/1990, art. 15 (depósito de 8%) e art. 18 §1º (multa de 40%)',
      url: 'https://www.planalto.gov.br/ccivil_03/leis/l8036consol.htm',
    },
    depositRateBp: 800,
    fineRateBp: 4000,
  },

  agreement: {
    validFrom: '2017-11-11',
    source: {
      label: 'CLT, art. 484-A (rescisão por acordo: metade do aviso indenizado e da multa do FGTS)',
      url: CLT,
    },
    noticeShareBp: 5000,
    fineRateBp: 2000,
  },

  notice: {
    validFrom: '2011-10-13',
    source: {
      label: 'Lei nº 12.506/2011 — aviso prévio de 30 dias + 3 por ano de serviço, até 90',
      url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2011/lei/l12506.htm',
    },
    employeeOnly: {
      validFrom: '2012-05-07',
      source: {
        label: 'TRT-3 sobre a Nota Técnica 184/2012 do MTE: proporcionalidade só a favor do empregado',
        url: 'https://portal.trt3.jus.br/internet/conheca-o-trt/comunicacao/noticias-juridicas/importadas-2013-2014/proporcionalidade-do-aviso-previo-so-se-aplica-a-empregados-01-03-2013-06-00-acs',
      },
    },
    baseDays: 30,
    daysPerYear: 3,
    maxDays: 90,
    resignationDays: 30,
  },

  vacation: {
    validFrom: '1988-10-05',
    source: {
      label: 'Constituição Federal, art. 7º, XVII (férias com 1/3 a mais)',
      url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
    },
    rules: {
      validFrom: '1977-04-13',
      source: {
        label: 'CLT, arts. 130, 134, 143, 146 e 147 (dias, abono de 1/3, férias proporcionais)',
        url: CLT,
      },
    },
    entitlementDays: 30,
    bonusDivisor: 3,
    soldMaxDivisor: 3,
    minPeriodDays: 5,
    fractionMinDays: 15,
  },

  thirteenth: {
    validFrom: '1962-07-26',
    source: {
      label: 'Lei nº 4.090/1962 — 1/12 por mês trabalhado; fração de 15 dias conta como mês',
      url: 'https://www.planalto.gov.br/ccivil_03/leis/l4090.htm',
    },
    installments: {
      validFrom: '1965-08-13',
      source: {
        label: 'Lei nº 4.749/1965 — 1ª parcela até novembro, 2ª até 20 de dezembro',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/l4749.htm',
      },
    },
    fractionMinDays: 15,
    firstInstallmentShareBp: 5000,
  },
};
