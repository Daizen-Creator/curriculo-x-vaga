import { NOME_NIVEL_FORMACAO, NOME_NIVEL_IDIOMA, nomeIdioma } from "./extratores";
import { normalizar } from "./texto";
import type { CurriculoAnalisado, Prioridade, VagaAnalisada } from "./tipos";

/**
 * exato    → o currículo usa a mesma palavra da vaga
 * sinonimo → o currículo tem a competência, mas escrita de outro jeito ("ReactJS" x "React")
 * faltando → não encontramos no currículo
 */
export type StatusItem = "exato" | "sinonimo" | "faltando";

export type ItemComparado = {
  id: string;
  nome: string;
  categoria: string;
  prioridade: Prioridade;
  status: StatusItem;
  termoVaga: string;
  termosCurriculo: string[];
  trechoVaga: string;
  trechoCurriculo: string | null;
  /** Aparece só na lista de habilidades, sem contexto de uso em uma experiência. */
  soNaListaDeHabilidades: boolean;
};

export type Criterio = {
  id: "experiencia" | "formacao" | `idioma-${string}`;
  titulo: string;
  prioridade: Prioridade;
  exigido: string;
  encontrado: string;
  /** 1 atende · 0,5 atende em parte · 0 não atende */
  atende: number;
};

/** Uma ação para a pessoa fazer. Itens parecidos ficam juntos numa ação só, com a lista em `itens`. */
export type Sugestao = { impacto: "alto" | "medio" | "baixo"; titulo: string; texto: string; itens?: string[] };

export type Comparacao = {
  nota: number | null;
  detalhesNota: { grupo: string; peso: number; aproveitamento: number }[];
  itens: ItemComparado[];
  criterios: Criterio[];
  sugestoes: Sugestao[];
};

export function formatarMeses(meses: number): string {
  if (meses <= 0) return "não identificado";
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const partes = [];
  if (anos) partes.push(`${anos} ${anos === 1 ? "ano" : "anos"}`);
  if (resto) partes.push(`${resto} ${resto === 1 ? "mês" : "meses"}`);
  return partes.join(" e ");
}

/**
 * "Escrito de outro jeito" só faz sentido quando a vaga usa um NOME curto ("React", "Node.js").
 * Se a vaga descreve com uma frase ("bancos de dados relacionais"), ninguém procura essa frase exata,
 * então quem escreveu "SQL" está certo.
 */
function escritoIgual(termoVaga: string, nome: string, termosCv: string[]): boolean {
  if (termosCv.includes(termoVaga)) return true;
  if (termoVaga.split(" ").length > 2) return true;
  return termosCv.includes(normalizar(nome));
}

/** Prefere um trecho com contexto a um link ("github.com/fulano" não mostra que a pessoa sabe Git). */
function melhorTrecho(trechos: string[]): string | null {
  return trechos.find((t) => !/https?:|www\.|\.com\//i.test(t)) ?? trechos[0] ?? null;
}

function compararItens(vaga: VagaAnalisada, cv: CurriculoAnalisado): ItemComparado[] {
  return vaga.competencias.map((req) => {
    const noCv = cv.competencias.find((c) => c.id === req.id);
    const status: StatusItem = !noCv ? "faltando" : escritoIgual(req.termoVaga, req.nome, noCv.termos) ? "exato" : "sinonimo";
    return {
      ...req,
      status,
      termosCurriculo: noCv?.termos ?? [],
      trechoCurriculo: noCv ? melhorTrecho(noCv.trechos) : null,
      soNaListaDeHabilidades: !!noCv && noCv.secoes.length > 0 && noCv.secoes.every((s) => s === "habilidades"),
    };
  });
}

function compararCriterios(vaga: VagaAnalisada, cv: CurriculoAnalisado): Criterio[] {
  const criterios: Criterio[] = [];

  if (vaga.anosMinimos) {
    const exigidoMeses = vaga.anosMinimos.anos * 12;
    criterios.push({
      id: "experiencia",
      titulo: "Tempo de experiência",
      prioridade: "obrigatorio",
      exigido: `${vaga.anosMinimos.anos}+ ${vaga.anosMinimos.anos === 1 ? "ano" : "anos"}`,
      encontrado: formatarMeses(cv.mesesExperiencia),
      atende: cv.mesesExperiencia >= exigidoMeses ? 1 : cv.mesesExperiencia >= exigidoMeses * 0.75 ? 0.5 : 0,
    });
  }

  for (const req of vaga.idiomas) {
    const tem = cv.idiomas.find((i) => i.idioma === req.idioma);
    const nivelExigido = req.nivel ?? 1;
    let atende = 0;
    if (tem) atende = (tem.nivel ?? nivelExigido) >= nivelExigido ? 1 : 0.5;
    criterios.push({
      id: `idioma-${req.idioma}`,
      titulo: nomeIdioma(req.idioma),
      prioridade: req.prioridade,
      exigido: req.nivel ? NOME_NIVEL_IDIOMA[req.nivel] : "qualquer nível",
      encontrado: tem ? (tem.nivel ? NOME_NIVEL_IDIOMA[tem.nivel] : "nível não informado") : "não encontrado",
      atende,
    });
  }

  if (vaga.formacao) {
    const req = vaga.formacao;
    const tem = cv.formacao;
    let atende = 0;
    if (tem && tem.nivel >= req.nivel) atende = tem.cursando && !req.aceitaCursando && tem.nivel === req.nivel ? 0.5 : 1;
    criterios.push({
      id: "formacao",
      titulo: "Formação",
      prioridade: req.prioridade,
      exigido: NOME_NIVEL_FORMACAO[req.nivel] + (req.aceitaCursando ? " (aceita cursando)" : ""),
      encontrado: tem ? NOME_NIVEL_FORMACAO[tem.nivel] + (tem.cursando ? " (cursando)" : "") : "não encontrada",
      atende,
    });
  }

  return criterios;
}

/** Pesos fixos e públicos: qualquer pessoa consegue refazer a conta. */
export const PESOS = { obrigatorios: 60, criterios: 25, desejaveis: 15 };

function calcularNota(itens: ItemComparado[], criterios: Criterio[]) {
  const aproveitamento = (lista: ItemComparado[]) =>
    lista.filter((i) => i.status !== "faltando").length / lista.length;

  const obrig = itens.filter((i) => i.prioridade === "obrigatorio");
  const desej = itens.filter((i) => i.prioridade === "desejavel");
  const grupos = [
    obrig.length && { grupo: "Requisitos obrigatórios", peso: PESOS.obrigatorios, aproveitamento: aproveitamento(obrig) },
    criterios.length && {
      grupo: "Experiência, formação e idiomas",
      peso: PESOS.criterios,
      aproveitamento: criterios.reduce((s, c) => s + c.atende, 0) / criterios.length,
    },
    desej.length && { grupo: "Diferenciais", peso: PESOS.desejaveis, aproveitamento: aproveitamento(desej) },
  ].filter((g): g is { grupo: string; peso: number; aproveitamento: number } => !!g);

  if (!grupos.length) return { nota: null, detalhesNota: [] };
  const pesoTotal = grupos.reduce((s, g) => s + g.peso, 0);
  // Grupos ausentes na vaga têm o peso redistribuído entre os presentes.
  const detalhesNota = grupos.map((g) => ({ ...g, peso: Math.round((g.peso / pesoTotal) * 100) }));
  const nota = Math.round(grupos.reduce((s, g) => s + (g.peso / pesoTotal) * g.aproveitamento * 100, 0));
  return { nota, detalhesNota };
}

function gerarSugestoes(itens: ItemComparado[], criterios: Criterio[], cv: CurriculoAnalisado): Sugestao[] {
  const sugestoes: Sugestao[] = [];

  // Critérios eliminatórios primeiro: são os que tiram a pessoa do processo de uma vez.
  for (const c of criterios.filter((c) => c.atende < 1 && c.prioridade === "obrigatorio")) {
    if (c.id === "experiencia" && cv.mesesExperiencia === 0) {
      sugestoes.push({
        impacto: "alto",
        titulo: "Coloque datas nas experiências",
        texto: `A vaga pede ${c.exigido} de experiência, mas o sistema não achou datas no seu currículo e contou zero. Escreva assim: "03/2021 – 06/2024".`,
      });
    } else {
      sugestoes.push({
        impacto: "alto",
        titulo: `${c.titulo}: deixe claro se você atende`,
        texto: `A vaga pede ${c.exigido}. No seu currículo o sistema leu: ${c.encontrado}. Se você atende, escreva isso com todas as letras.`,
      });
    }
  }

  const faltando = itens.filter((i) => i.status === "faltando" && i.prioridade === "obrigatorio");
  if (faltando.length) {
    sugestoes.push({
      impacto: "alto",
      titulo: faltando.length === 1 ? "Falta 1 requisito da vaga" : `Faltam ${faltando.length} requisitos da vaga`,
      texto: "Se você já usou algum, escreva o nome em Habilidades e mostre onde usou em uma experiência. Se não usou, não invente: é o que vale estudar.",
      itens: faltando.map((i) => i.nome),
    });
  }

  const outroJeito = itens.filter((i) => i.status === "sinonimo");
  if (outroJeito.length) {
    sugestoes.push({
      impacto: "medio",
      titulo: "Escreva como a vaga escreve",
      texto: 'Você tem, mas escreveu diferente. Muitos ATS procuram a palavra igual. Basta trocar ou incluir o nome que a vaga usa.',
      itens: outroJeito.map((i) => `${i.nome} (você escreveu "${i.termosCurriculo[0]}")`),
    });
  }

  const soNaLista = itens.filter((i) => i.soNaListaDeHabilidades && i.prioridade === "obrigatorio");
  if (soNaLista.length) {
    sugestoes.push({
      impacto: "medio",
      titulo: "Mostre onde você usou",
      texto: "Estão só na lista de habilidades. Uma frase numa experiência (\"criei X com Y\") vale mais para o ATS e para quem lê.",
      itens: soNaLista.map((i) => i.nome),
    });
  }

  const diferenciais = itens.filter((i) => i.status === "faltando" && i.prioridade === "desejavel");
  if (diferenciais.length) {
    sugestoes.push({
      impacto: "baixo",
      titulo: "Diferenciais que você não citou",
      texto: "Não eliminam, mas somam pontos. Se você tem contato com algum, inclua.",
      itens: diferenciais.map((i) => i.nome),
    });
  }

  return sugestoes;
}

export function comparar(vaga: VagaAnalisada, cv: CurriculoAnalisado): Comparacao {
  const itens = compararItens(vaga, cv);
  const criterios = compararCriterios(vaga, cv);
  return { ...calcularNota(itens, criterios), itens, criterios, sugestoes: gerarSugestoes(itens, criterios, cv) };
}
