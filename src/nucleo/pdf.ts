/**
 * Lê o PDF dentro do navegador, do jeito "ingênuo" que muitos ATS leem:
 * linha a linha, de cima para baixo e da esquerda para a direita, ignorando colunas.
 * Nada é enviado para servidor nenhum.
 */
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { LayoutPdf } from "./ats";

GlobalWorkerOptions.workerSrc = workerUrl;

type Fragmento = { texto: string; x: number; y: number; largura: number };

export type LeituraPdf = { texto: string; layout: LayoutPdf };

/** Ícones de fontes (área de uso privado do Unicode) e caracteres irreconhecíveis. */
const RE_ESTRANHO = /[-�]/g;

const contarPalavras = (t: string) => t.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).length;

/**
 * Texto dos dois lados de um espaço grande = provável segunda coluna.
 * Exceção: data alinhada à direita ("Analista ....... 03/2021 – Atual") é layout comum e inofensivo.
 */
function pareceColuna(blocos: string[]): boolean {
  if (blocos.length < 2) return false;
  const direita = blocos.slice(1).join(" ");
  const ehSoData = /\d{4}/.test(direita) && contarPalavras(direita) <= 6;
  return !ehSoData && contarPalavras(blocos[0]) >= 1 && contarPalavras(direita) >= 2;
}

export async function lerPdf(arquivo: File): Promise<LeituraPdf> {
  const dados = new Uint8Array(await arquivo.arrayBuffer());
  const doc = await getDocument({ data: dados }).promise;

  const linhasTexto: string[] = [];
  let linhasDivididas = 0;

  for (let p = 1; p <= doc.numPages; p++) {
    const pagina = await doc.getPage(p);
    const larguraPagina = pagina.getViewport({ scale: 1 }).width;
    const conteudo = await pagina.getTextContent();

    const fragmentos: Fragmento[] = [];
    for (const item of conteudo.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      fragmentos.push({ texto: item.str, x: item.transform[4], y: item.transform[5], largura: item.width });
    }

    // Agrupa fragmentos na mesma altura (tolerância de 3pt) em uma linha.
    fragmentos.sort((a, b) => b.y - a.y || a.x - b.x);
    const linhas: Fragmento[][] = [];
    for (const f of fragmentos) {
      const ultima = linhas[linhas.length - 1];
      if (ultima && Math.abs(ultima[0].y - f.y) <= 3) ultima.push(f);
      else linhas.push([f]);
    }

    for (const linha of linhas) {
      linha.sort((a, b) => a.x - b.x);
      // Blocos separados por um espaço grande na mesma linha
      const blocos: string[] = [""];
      let fimAnterior: number | null = null;
      for (const f of linha) {
        if (fimAnterior !== null) {
          const espaco = f.x - fimAnterior;
          const atual = blocos[blocos.length - 1];
          if (espaco > larguraPagina * 0.12) blocos.push("");
          else if (espaco > 1 && !atual.endsWith(" ") && !f.texto.startsWith(" ")) blocos[blocos.length - 1] += " ";
        }
        blocos[blocos.length - 1] += f.texto;
        fimAnterior = f.x + f.largura;
      }
      if (pareceColuna(blocos)) linhasDivididas++;
      linhasTexto.push(blocos.map((b) => b.trim()).join("   "));
    }
    linhasTexto.push("");
  }

  const texto = linhasTexto.join("\n").trim();
  return {
    texto,
    layout: {
      paginas: doc.numPages,
      linhasDivididas,
      caracteresEstranhos: (texto.match(RE_ESTRANHO) ?? []).length,
    },
  };
}
