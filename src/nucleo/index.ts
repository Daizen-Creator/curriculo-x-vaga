import { CONFIG_PADRAO, simularATS, type ConfigATS, type LayoutPdf } from "./ats";
import { comparar } from "./comparar";
import { analisarCurriculo } from "./curriculo";
import { analisarVaga } from "./vaga";

export function analisar(
  textoCurriculo: string,
  textoVaga: string,
  layout: LayoutPdf | null = null,
  hoje = new Date(),
  config: ConfigATS = CONFIG_PADRAO,
) {
  const vaga = analisarVaga(textoVaga);
  const curriculo = analisarCurriculo(textoCurriculo, hoje);
  const comparacao = comparar(vaga, curriculo);
  const ats = simularATS(curriculo, comparacao, vaga, layout, config);
  return { vaga, curriculo, comparacao, ats, layout };
}

export type Analise = ReturnType<typeof analisar>;
