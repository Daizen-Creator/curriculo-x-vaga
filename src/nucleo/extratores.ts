import { contemAlgum, normalizar, regexTermo } from "./texto";
import type { Formacao, Idioma } from "./tipos";

// ---------- Idiomas ----------

const IDIOMAS: Record<string, { nome: string; termos: string[] }> = {
  ingles: { nome: "Inglês", termos: ["ingles", "english"] },
  espanhol: { nome: "Espanhol", termos: ["espanhol", "spanish"] },
  frances: { nome: "Francês", termos: ["frances", "french"] },
  alemao: { nome: "Alemão", termos: ["alemao", "german"] },
  italiano: { nome: "Italiano", termos: ["italiano", "italian"] },
  mandarim: { nome: "Mandarim", termos: ["mandarim", "chines"] },
  japones: { nome: "Japonês", termos: ["japones", "japanese"] },
};

const NIVEIS_IDIOMA: [string, number][] = [
  ["nativo", 5], ["native", 5], ["lingua materna", 5],
  ["fluente", 4], ["fluencia", 4], ["fluent", 4], ["c2", 4], ["c1", 4],
  ["avancado", 3], ["advanced", 3], ["b2", 3],
  ["intermediario", 2], ["intermediate", 2], ["conversacao", 2], ["b1", 2],
  ["basico", 1], ["basic", 1], ["leitura", 1], ["instrumental", 1], ["tecnico", 1], ["a2", 1], ["a1", 1],
];

export const NOME_NIVEL_IDIOMA: Record<number, string> = {
  1: "básico", 2: "intermediário", 3: "avançado", 4: "fluente", 5: "nativo",
};

export function nomeIdioma(chave: string): string {
  return IDIOMAS[chave]?.nome ?? chave;
}

function nivelNoTrecho(trechoNorm: string): number | null {
  let melhor: number | null = null;
  for (const [termo, nivel] of NIVEIS_IDIOMA) {
    if (regexTermo(termo).test(trechoNorm)) melhor = Math.max(melhor ?? 0, nivel);
  }
  return melhor;
}

/** Encontra idiomas e o nível declarado mais próximo de cada um. */
export function idiomasNaLinha(linhaOriginal: string): Idioma[] {
  const norm = normalizar(linhaOriginal);
  const posicoes: { chave: string; indice: number }[] = [];
  for (const [chave, { termos }] of Object.entries(IDIOMAS)) {
    for (const termo of termos) {
      const m = regexTermo(termo).exec(norm);
      if (m) {
        posicoes.push({ chave, indice: m.index });
        break;
      }
    }
  }
  posicoes.sort((a, b) => a.indice - b.indice);
  return posicoes.map((p, i) => {
    const fim = posicoes[i + 1]?.indice ?? norm.length;
    let nivel = nivelNoTrecho(norm.slice(p.indice, fim));
    // "Avançado em inglês": o nível vem antes do idioma
    if (nivel === null) nivel = nivelNoTrecho(norm.slice(posicoes[i - 1]?.indice ?? 0, p.indice));
    return { idioma: p.chave, nivel, trecho: linhaOriginal };
  });
}

/** Junta ocorrências repetidas, mantendo o maior nível de cada idioma. */
export function juntarIdiomas<T extends Idioma>(lista: T[]): T[] {
  const porIdioma = new Map<string, T>();
  for (const item of lista) {
    const atual = porIdioma.get(item.idioma);
    if (!atual || (item.nivel ?? 0) > (atual.nivel ?? 0)) porIdioma.set(item.idioma, item);
  }
  return [...porIdioma.values()];
}

// ---------- Formação ----------

const NIVEIS_FORMACAO: [number, string[]][] = [
  [6, ["doutorado", "phd", "doutor", "doutora"]],
  [5, ["mestrado", "mestre", "master"]],
  [4, ["pos graduacao", "pos-graduacao", "especializacao", "mba"]],
  [3, ["ensino superior", "superior completo", "superior incompleto", "nivel superior", "graduacao", "graduado", "graduada",
       "bacharelado", "bacharel", "licenciatura", "tecnologo", "tecnologia em", "faculdade", "universidade"]],
  [2, ["curso tecnico", "tecnico em", "ensino tecnico"]],
  [1, ["ensino medio"]],
];

export const NOME_NIVEL_FORMACAO: Record<number, string> = {
  1: "ensino médio", 2: "curso técnico", 3: "ensino superior", 4: "pós-graduação/MBA", 5: "mestrado", 6: "doutorado",
};

const SINAIS_CURSANDO = ["cursando", "em andamento", "em curso", "previsao de conclusao", "conclusao prevista", "incompleto"];

export function formacaoNaLinha(linhaOriginal: string): Formacao | null {
  const norm = normalizar(linhaOriginal);
  for (const [nivel, termos] of NIVEIS_FORMACAO) {
    if (contemAlgum(norm, termos)) {
      return { nivel, cursando: contemAlgum(norm, SINAIS_CURSANDO), trecho: linhaOriginal };
    }
  }
  return null;
}

export function indicaCursando(linhaOriginal: string): boolean {
  return contemAlgum(normalizar(linhaOriginal), SINAIS_CURSANDO);
}
