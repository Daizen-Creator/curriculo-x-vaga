import listaCompetencias from "../dados/competencias.json";
import type { Competencia } from "./tipos";

/**
 * Deixa o texto em um formato comparável: minúsculas, sem acentos e sem pontuação
 * irrelevante. Mantém + # . / & - porque fazem parte de termos como "c#", "node.js" e "ci/cd".
 */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[–—]/g, "-")
    .replace(/[^a-z0-9+#./&-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Cria uma busca que só aceita o termo inteiro: "java" não casa com "javascript".
 * Um ponto antes do termo também bloqueia: o "js" de "next.js" não é JavaScript.
 */
export function regexTermo(termoNormalizado: string, global = false): RegExp {
  return new RegExp(`(?<![a-z0-9+#.])${escaparRegex(termoNormalizado)}(?![a-z0-9+#])`, global ? "g" : "");
}

export function contemTermo(textoNormalizado: string, termoNormalizado: string): boolean {
  return regexTermo(termoNormalizado).test(textoNormalizado);
}

export function contemAlgum(textoNormalizado: string, termos: readonly string[]): boolean {
  return termos.some((t) => contemTermo(textoNormalizado, t));
}

export function contarPalavras(texto: string): number {
  return texto.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).length;
}

export function dividirLinhas(texto: string): string[] {
  return texto.split(/\r?\n/).map((l) => l.trim());
}

type CompetenciaCompilada = Competencia & { buscas: { termo: string; regex: RegExp }[] };

export const COMPETENCIAS: CompetenciaCompilada[] = (listaCompetencias as Competencia[]).map((c) => ({
  ...c,
  // Termos mais longos primeiro: em "react native" queremos reportar o termo mais específico.
  buscas: [...new Set(c.sinonimos.map(normalizar))]
    .sort((a, b) => b.length - a.length)
    .map((termo) => ({ termo, regex: regexTermo(termo) })),
}));

export type Ocorrencia = { id: string; termo: string };

/** Lista as competências do dicionário encontradas em uma linha (já normalizada). */
export function competenciasNaLinha(linhaNormalizada: string): Ocorrencia[] {
  const achadas: Ocorrencia[] = [];
  for (const c of COMPETENCIAS) {
    const busca = c.buscas.find((b) => b.regex.test(linhaNormalizada));
    if (busca) achadas.push({ id: c.id, termo: busca.termo });
  }
  return achadas;
}

export function competenciaPorId(id: string): CompetenciaCompilada {
  const c = COMPETENCIAS.find((x) => x.id === id);
  if (!c) throw new Error(`Competência desconhecida: ${id}`);
  return c;
}

/** Linha que parece título de seção: curta, sem ser uma frase. */
export function pareceTitulo(linhaOriginal: string, chaves: readonly string[]): boolean {
  const semMarcador = linhaOriginal.replace(/^[\s•·▪●○◦*>-]+/, "");
  if (semMarcador !== linhaOriginal.trimStart()) return false; // itens de lista não são títulos
  const norm = normalizar(semMarcador).replace(/[.:]+$/, "").trim();
  if (!norm) return false;
  const palavras = norm.split(" ").length;
  const terminaComDoisPontos = /:\s*$/.test(semMarcador);
  if (palavras > (terminaComDoisPontos ? 8 : 5)) return false;
  return chaves.some((k) => norm === k || norm.startsWith(k + " "));
}
