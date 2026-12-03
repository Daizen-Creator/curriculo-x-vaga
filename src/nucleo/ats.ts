/**
 * Simulador de ATS (Applicant Tracking System).
 *
 * Reproduz, com regras abertas, os momentos em que um ATS costuma tirar alguém do processo:
 *   1. Leitura  → o sistema não extrai o texto ou se perde no layout.
 *   2. Filtros  → critérios eliminatórios que o recrutador configura.
 *   3. Ranking  → pontuação por palavras-chave, cargo e requisitos. Quem fica no fim da lista não é visto.
 *   4. Avisos   → coisas que não eliminam sozinhas, mas pesam contra (lacunas, localização, dados pessoais).
 *
 * Cada empresa configura o próprio ATS. Isto é uma simulação educativa, não a cópia de um produto.
 */
import { formatarMeses, type Comparacao, type ItemComparado } from "./comparar";
import { NOME_NIVEL_FORMACAO, NOME_NIVEL_IDIOMA, nomeIdioma } from "./extratores";
import { competenciaPorId, normalizar } from "./texto";
import type { CurriculoAnalisado, SecaoCurriculo, VagaAnalisada } from "./tipos";

/** Informações que só existem quando o currículo vem de um PDF. */
export type LayoutPdf = {
  paginas: number;
  /** Linhas com um espaço grande no meio: sinal de duas colunas ou tabela. */
  linhasDivididas: number;
  /** Ícones e símbolos que viram lixo quando o texto é extraído. */
  caracteresEstranhos: number;
  nomeArquivo?: string;
};

/** O que o recrutador ajusta no sistema. */
export type ConfigATS = {
  /** % mínimo de palavras-chave obrigatórias para não ser eliminado. */
  corte: number;
  /** Quando ligado, sinônimo não vale nada: só a palavra exata da vaga. */
  exigirTermoExato: boolean;
};

export const CONFIG_PADRAO: ConfigATS = { corte: 50, exigirTermoExato: false };

/** Abaixo desta posição no ranking, o currículo tende a ficar no fim da lista. */
export const RANKING_RISCO = 70;

export type Status = "ok" | "alerta" | "erro";
export type Verificacao = { id: string; titulo: string; status: Status; detalhe: string };
export type Filtro = { id: string; titulo: string; passou: boolean; detalhe: string };
export type Veredito = "aprovado" | "risco" | "descartado";
export type CampoFicha = { campo: string; valor: string | null };
export type ParteRanking = { nome: string; peso: number; valor: number };

export type ResultadoATS = {
  veredito: Veredito;
  motivos: string[];
  ranking: { nota: number; partes: ParteRanking[] };
  leitura: Verificacao[];
  filtros: Filtro[];
  avisos: Verificacao[];
  palavrasChave: { nota: number | null; exatas: string[]; parciais: string[]; ausentes: string[] };
  ficha: CampoFicha[];
};

// ---------- 1. Leitura ----------

const SECOES_ESSENCIAIS: [SecaoCurriculo, string][] = [
  ["experiencia", "Experiência"],
  ["formacao", "Formação"],
  ["habilidades", "Habilidades"],
];

function verificarLeitura(cv: CurriculoAnalisado, layout: LayoutPdf | null): Verificacao[] {
  const v: Verificacao[] = [];

  if (cv.palavras < 20) {
    v.push({
      id: "texto",
      titulo: "Texto legível",
      status: "erro",
      detalhe: layout
        ? "Quase não saiu texto do arquivo. O PDF parece ser uma imagem (scan, foto ou Canva exportado como imagem). Para o ATS, ele está em branco."
        : "Texto curto demais para analisar.",
    });
  } else if (cv.palavras < 150) {
    v.push({
      id: "texto",
      titulo: "Texto legível",
      status: "alerta",
      detalhe: `Só ${cv.palavras} palavras. Com pouco texto, sobra pouca palavra-chave para o ATS achar.`,
    });
  } else {
    v.push({ id: "texto", titulo: "Texto legível", status: "ok", detalhe: `${cv.palavras} palavras lidas.` });
  }
  if (cv.palavras > 1200) {
    v.push({
      id: "tamanho",
      titulo: "Tamanho do texto",
      status: "alerta",
      detalhe: `${cv.palavras} palavras. Texto longo dilui as palavras-chave. Corte o que não tem a ver com a vaga.`,
    });
  }

  if (layout) {
    v.push(
      layout.linhasDivididas >= 4
        ? {
            id: "colunas",
            titulo: "Layout em uma coluna",
            status: "alerta",
            detalhe: `${layout.linhasDivididas} linhas foram lidas com duas coisas lado a lado, sinal de colunas ou tabela. Muitos ATS leem da esquerda para a direita e misturam tudo. Veja na aba "Texto lido".`,
          }
        : { id: "colunas", titulo: "Layout em uma coluna", status: "ok", detalhe: "A ordem de leitura faz sentido." },
    );
    v.push(
      layout.caracteresEstranhos > 3
        ? {
            id: "simbolos",
            titulo: "Ícones e símbolos",
            status: "alerta",
            detalhe: `${layout.caracteresEstranhos} caracteres viraram símbolos estranhos, quase sempre ícones de telefone, e-mail ou bolinhas de nível. Troque por texto, como "Telefone:".`,
          }
        : { id: "simbolos", titulo: "Ícones e símbolos", status: "ok", detalhe: "Nenhum símbolo problemático." },
    );
    if (layout.paginas > 2) {
      v.push({
        id: "paginas",
        titulo: "Número de páginas",
        status: "alerta",
        detalhe: `${layout.paginas} páginas. O ideal é 1 ou 2: alguns sistemas só leem o começo, e o recrutador também.`,
      });
    }
  }

  v.push(
    cv.email
      ? { id: "email", titulo: "E-mail", status: "ok", detalhe: "Encontrado." }
      : { id: "email", titulo: "E-mail", status: "erro", detalhe: "Não encontrado. Sem e-mail, ninguém consegue te chamar." },
  );
  v.push(
    cv.telefone
      ? { id: "telefone", titulo: "Telefone", status: "ok", detalhe: "Encontrado." }
      : { id: "telefone", titulo: "Telefone", status: "alerta", detalhe: "Não encontrado. Escreva assim: (11) 98765-4321." },
  );

  const faltando = SECOES_ESSENCIAIS.filter(([s]) => !cv.secoes.includes(s)).map(([, nome]) => nome);
  v.push(
    faltando.length
      ? {
          id: "secoes",
          titulo: "Títulos das seções",
          status: "alerta",
          detalhe: `Não reconhecemos: ${faltando.join(", ")}. Use títulos comuns, como "Experiência Profissional", "Formação Acadêmica" e "Habilidades". Título criativo ("Minha jornada") confunde o sistema.`,
        }
      : { id: "secoes", titulo: "Títulos das seções", status: "ok", detalhe: "Experiência, formação e habilidades reconhecidas." },
  );

  if (cv.secoes.includes("experiencia") && cv.periodos.length === 0) {
    v.push({
      id: "datas",
      titulo: "Datas das experiências",
      status: "alerta",
      detalhe: 'Não conseguimos ler as datas. Use "MM/AAAA – MM/AAAA" ou "Mar 2021 – Atual".',
    });
  }

  return v;
}

// ---------- 2. Palavras-chave e ranking ----------

/** Quanto vale cada requisito no ranking. Termo exato usado numa experiência vale mais que numa lista solta. */
function valorItem(item: ItemComparado, config: ConfigATS): number {
  if (item.status === "faltando") return 0;
  if (item.status === "sinonimo") return config.exigirTermoExato ? 0 : 0.5;
  return item.soNaListaDeHabilidades ? 0.85 : 1;
}

/** Valor para o corte: o filtro só olha se a palavra existe, não onde. */
function valorCorte(item: ItemComparado, config: ConfigATS): number {
  if (item.status === "exato") return 1;
  if (item.status === "sinonimo") return config.exigirTermoExato ? 0 : 0.5;
  return 0;
}

const IGNORAR_NO_CARGO = new Set([
  "junior", "jr", "pleno", "pl", "senior", "sr", "de", "da", "do", "das", "dos", "em", "e", "para", "i", "ii", "iii", "iv",
  "a", "o", "na", "no", "estagio", "estagiario", "estagiaria", "vaga", "pessoa",
]);

/** Palavras do cargo reduzidas ao radical: "Desenvolvedora" e "Desenvolvedor(a)" viram a mesma coisa. */
function radicaisCargo(cargo: string): string[] {
  return normalizar(cargo.replace(/\((?:a|o|as|os|e)\)/gi, ""))
    .split(/[\s/.-]+/)
    .filter((p) => p.length >= 2 && !IGNORAR_NO_CARGO.has(p))
    .map((p) => p.slice(0, 5));
}

/** 0 a 1: quanto o cargo mais parecido do currículo cobre o título da vaga. */
export function semelhancaCargo(tituloVaga: string, cargos: string[]): { valor: number; melhor: string | null } {
  const alvo = [...new Set(radicaisCargo(tituloVaga))];
  if (!alvo.length) return { valor: 1, melhor: null };
  let melhor: { valor: number; melhor: string | null } = { valor: 0, melhor: null };
  for (const cargo of cargos) {
    const meus = new Set(radicaisCargo(cargo));
    const valor = alvo.filter((r) => meus.has(r)).length / alvo.length;
    if (valor > melhor.valor) melhor = { valor, melhor: cargo };
  }
  return melhor;
}

function calcularRanking(
  cv: CurriculoAnalisado,
  comp: Comparacao,
  vaga: VagaAnalisada,
  config: ConfigATS,
): ResultadoATS["ranking"] {
  const media = (itens: ItemComparado[]) => itens.reduce((s, i) => s + valorItem(i, config), 0) / itens.length;
  const obrig = comp.itens.filter((i) => i.prioridade === "obrigatorio");
  const desej = comp.itens.filter((i) => i.prioridade === "desejavel");

  const partes: ParteRanking[] = [];
  if (obrig.length) partes.push({ nome: "Palavras-chave obrigatórias", peso: 55, valor: media(obrig) });
  if (vaga.titulo) partes.push({ nome: "Cargo parecido com o da vaga", peso: 15, valor: semelhancaCargo(vaga.titulo, cv.cargos).valor });
  if (comp.criterios.length) {
    partes.push({
      nome: "Experiência, formação e idiomas",
      peso: 15,
      valor: comp.criterios.reduce((s, c) => s + c.atende, 0) / comp.criterios.length,
    });
  }
  if (desej.length) partes.push({ nome: "Diferenciais", peso: 15, valor: media(desej) });

  const pesoTotal = partes.reduce((s, p) => s + p.peso, 0) || 1;
  const normalizadas = partes.map((p) => ({ ...p, peso: Math.round((p.peso / pesoTotal) * 100) }));
  const nota = Math.round(partes.reduce((s, p) => s + (p.peso / pesoTotal) * p.valor * 100, 0));
  return { nota, partes: normalizadas };
}

// ---------- 3. Filtros eliminatórios ----------

function aplicarFiltros(
  cv: CurriculoAnalisado,
  comp: Comparacao,
  notaPalavras: number | null,
  leitura: Verificacao[],
  config: ConfigATS,
): Filtro[] {
  const f: Filtro[] = [];

  const ilegivel = leitura.find((x) => x.id === "texto")?.status === "erro";
  f.push({
    id: "leitura",
    titulo: "Currículo legível",
    passou: !ilegivel,
    detalhe: ilegivel ? "O sistema não achou texto para analisar." : "O sistema conseguiu ler o arquivo.",
  });

  if (notaPalavras !== null) {
    f.push({
      id: "palavras-chave",
      titulo: `Palavras-chave obrigatórias (corte de ${config.corte}%)`,
      passou: notaPalavras >= config.corte,
      detalhe: `Você tem ${notaPalavras}% das palavras-chave obrigatórias${config.exigirTermoExato ? ", contando só o termo exato" : ""}.`,
    });
  }

  for (const c of comp.criterios.filter((c) => c.prioridade === "obrigatorio")) {
    let detalhe = `A vaga pede ${c.exigido}. No seu currículo: ${c.encontrado}.`;
    if (c.id === "experiencia" && cv.mesesExperiencia === 0) detalhe += " Sem datas legíveis, o sistema conta zero.";
    f.push({ id: c.id, titulo: c.id === "experiencia" ? "Tempo mínimo de experiência" : c.titulo, passou: c.atende === 1, detalhe });
  }

  return f;
}

// ---------- 4. Avisos ----------

const MESES_POR_SENIORIDADE = { junior: 0, pleno: 24, senior: 60 } as const;
const NOME_SENIORIDADE = { junior: "júnior", pleno: "pleno", senior: "sênior" } as const;
const NOMES_GENERICOS = /^(curriculo|curriculum|cv|resume|documento|document|arquivo|untitled|sem titulo|novo|final|download)[\s_-]*(\d+|v\d+|final|novo|atualizado)?$/;

function nomeMes(mesAbsoluto: number): string {
  const ano = Math.floor((mesAbsoluto - 1) / 12);
  const mes = ((mesAbsoluto - 1) % 12) + 1;
  return `${String(mes).padStart(2, "0")}/${ano}`;
}

function gerarAvisos(cv: CurriculoAnalisado, vaga: VagaAnalisada, layout: LayoutPdf | null): Verificacao[] {
  const a: Verificacao[] = [];

  if (vaga.titulo) {
    const { valor, melhor } = semelhancaCargo(vaga.titulo, cv.cargos);
    if (!cv.cargos.length) {
      a.push({
        id: "cargo",
        titulo: "Cargo",
        status: "alerta",
        detalhe: "Não achamos cargos com data no currículo. Muitos ATS dão pontos quando seu cargo parece com o título da vaga.",
      });
    } else if (valor < 0.5) {
      a.push({
        id: "cargo",
        titulo: "Cargo",
        status: "alerta",
        detalhe: `A vaga é "${vaga.titulo}" e seu cargo mais parecido é "${melhor ?? cv.cargos[0]}". Se o trabalho foi o mesmo, use um nome de cargo próximo do mercado.`,
      });
    } else {
      a.push({ id: "cargo", titulo: "Cargo", status: "ok", detalhe: `"${melhor}" combina com "${vaga.titulo}".` });
    }
  }

  if (vaga.senioridade && cv.mesesExperiencia > 0 && cv.mesesExperiencia < MESES_POR_SENIORIDADE[vaga.senioridade]) {
    a.push({
      id: "senioridade",
      titulo: "Senioridade",
      status: "alerta",
      detalhe: `A vaga é ${NOME_SENIORIDADE[vaga.senioridade]} e o currículo soma ${formatarMeses(cv.mesesExperiencia)}. Muito ATS e recrutador usam o tempo para estimar o nível.`,
    });
  }

  if (vaga.modelo === "presencial" || vaga.modelo === "hibrido") {
    if (vaga.uf && cv.uf && vaga.uf !== cv.uf) {
      a.push({
        id: "local",
        titulo: "Localização",
        status: "alerta",
        detalhe: `A vaga é ${vaga.modelo === "hibrido" ? "híbrida" : "presencial"} em ${vaga.uf} e seu currículo diz ${cv.uf}. Filtro por região é comum. Se topa mudar, escreva "Disponível para mudança".`,
      });
    } else if (!cv.uf) {
      a.push({
        id: "local",
        titulo: "Localização",
        status: "alerta",
        detalhe: 'A vaga não é remota e não achamos sua cidade. Coloque no topo, assim: "São Paulo - SP".',
      });
    }
  }

  for (const l of cv.lacunas.filter((l) => l.meses >= 12)) {
    a.push({
      id: `lacuna-${l.depoisDe}`,
      titulo: "Intervalo sem experiência",
      status: "alerta",
      detalhe: `${formatarMeses(l.meses)} sem experiência depois de ${nomeMes(l.depoisDe)}. Alguns filtros marcam isso. Se estudou, fez freela ou cuidou de alguém, vale citar.`,
    });
  }

  if (cv.periodos.some((p) => p.soAno)) {
    a.push({
      id: "so-ano",
      titulo: "Datas sem mês",
      status: "alerta",
      detalhe: 'Algumas datas têm só o ano ("2020 – 2022"). O ATS precisa chutar o mês e pode contar menos tempo. Use "03/2020 – 08/2022".',
    });
  }

  const repetidas = cv.repeticoes.filter((r) => r.vezes > 8);
  if (repetidas.length) {
    a.push({
      id: "repeticao",
      titulo: "Repetição de palavra-chave",
      status: "alerta",
      detalhe: `${repetidas.map((r) => `${competenciaPorId(r.id).nome} (${r.vezes}x)`).join(", ")}. Repetir demais parece truque, e alguns sistemas penalizam. Cite onde usou, sem encher.`,
    });
  }

  if (cv.dadosSensiveis.length) {
    a.push({
      id: "dados-pessoais",
      titulo: "Dados pessoais desnecessários",
      status: "alerta",
      detalhe: `Encontramos: ${cv.dadosSensiveis.join(", ")}. Isso não ajuda na vaga e pode gerar viés. Pela LGPD, o ideal é não colocar.`,
    });
  }

  if (layout?.nomeArquivo) {
    const base = normalizar(layout.nomeArquivo.replace(/\.pdf$/i, "").replace(/[_]+/g, " "));
    if (NOMES_GENERICOS.test(base) || /^\d+$/.test(base)) {
      a.push({
        id: "arquivo",
        titulo: "Nome do arquivo",
        status: "alerta",
        detalhe: `"${layout.nomeArquivo}" se perde no meio de cem currículos. Use algo como "Nome-Sobrenome-Curriculo.pdf".`,
      });
    }
  }

  return a;
}

// ---------- Ficha ----------

function montarFicha(cv: CurriculoAnalisado): CampoFicha[] {
  return [
    { campo: "Nome", valor: cv.nome },
    { campo: "E-mail", valor: cv.email },
    { campo: "Telefone", valor: cv.telefone },
    { campo: "Local", valor: cv.uf },
    { campo: "LinkedIn", valor: cv.linkedin },
    { campo: "Último cargo", valor: cv.cargos[0] ?? null },
    { campo: "Experiência", valor: cv.mesesExperiencia ? formatarMeses(cv.mesesExperiencia) : null },
    {
      campo: "Formação",
      valor: cv.formacao ? NOME_NIVEL_FORMACAO[cv.formacao.nivel] + (cv.formacao.cursando ? " (cursando)" : "") : null,
    },
    {
      campo: "Idiomas",
      valor: cv.idiomas.length
        ? cv.idiomas.map((i) => `${nomeIdioma(i.idioma)}${i.nivel ? ` (${NOME_NIVEL_IDIOMA[i.nivel]})` : ""}`).join(", ")
        : null,
    },
    {
      campo: "Competências",
      valor: cv.competencias.length ? cv.competencias.map((c) => competenciaPorId(c.id).nome).join(", ") : null,
    },
  ];
}

// ---------- Simulação completa ----------

export function simularATS(
  cv: CurriculoAnalisado,
  comp: Comparacao,
  vaga: VagaAnalisada,
  layout: LayoutPdf | null = null,
  config: ConfigATS = CONFIG_PADRAO,
): ResultadoATS {
  const obrig = comp.itens.filter((i) => i.prioridade === "obrigatorio");
  const notaPalavras = obrig.length
    ? Math.round((obrig.reduce((s, i) => s + valorCorte(i, config), 0) / obrig.length) * 100)
    : null;

  const leitura = verificarLeitura(cv, layout);
  const filtros = aplicarFiltros(cv, comp, notaPalavras, leitura, config);
  const avisos = gerarAvisos(cv, vaga, layout);
  const ranking = calcularRanking(cv, comp, vaga, config);

  const reprovados = filtros.filter((x) => !x.passou);
  const problemas = [...leitura, ...avisos].filter((x) => x.status !== "ok");

  let veredito: Veredito;
  let motivos: string[];
  if (reprovados.length) {
    veredito = "descartado";
    motivos = reprovados.map((x) => `${x.titulo}: ${x.detalhe}`);
  } else if (ranking.nota < RANKING_RISCO || leitura.some((x) => x.status === "erro") || problemas.length >= 3) {
    veredito = "risco";
    motivos = [
      ...(ranking.nota < RANKING_RISCO
        ? [`Passou nos filtros, mas fez ${ranking.nota} pontos no ranking. Deve aparecer no fim da lista.`]
        : []),
      ...problemas.slice(0, 4).map((x) => `${x.titulo}: ${x.detalhe}`),
    ];
  } else {
    veredito = "aprovado";
    motivos = [`Passou nos filtros e fez ${ranking.nota} pontos no ranking. Agora quem decide é uma pessoa.`];
  }

  return {
    veredito,
    motivos,
    ranking,
    leitura,
    filtros,
    avisos,
    palavrasChave: {
      nota: notaPalavras,
      exatas: comp.itens.filter((i) => i.status === "exato").map((i) => i.nome),
      parciais: comp.itens.filter((i) => i.status === "sinonimo").map((i) => i.nome),
      ausentes: comp.itens.filter((i) => i.status === "faltando").map((i) => i.nome),
    },
    ficha: montarFicha(cv),
  };
}
