import type { ResultadoATS } from "../nucleo/ats";
import { RANKING_RISCO } from "../nucleo/ats";

type Estado = "passou" | "ressalva" | "parou" | "fundo" | "nao-chegou";
type Etapa = { nome: string; estado: Estado; texto: string };

const ICONE: Record<Estado, string> = { passou: "✓", ressalva: "✓", parou: "✕", fundo: "!", "nao-chegou": "" };

/** As 4 etapas por que um currículo passa dentro do ATS, e onde este parou. */
export function montarEtapas(ats: ResultadoATS): Etapa[] {
  const erroLeitura = ats.leitura.find((l) => l.status === "erro" && l.id === "texto");
  const alertasLeitura = ats.leitura.filter((l) => l.status !== "ok").length;
  const reprovados = ats.filtros.filter((f) => !f.passou && f.id !== "leitura");

  const etapas: Etapa[] = [];
  etapas.push(
    erroLeitura
      ? { nome: "Leitura do arquivo", estado: "parou", texto: "O sistema não conseguiu ler o texto do arquivo." }
      : alertasLeitura
        ? { nome: "Leitura do arquivo", estado: "ressalva", texto: `Leu, mas com ${alertasLeitura} ${alertasLeitura === 1 ? "problema" : "problemas"} de formato.` }
        : { nome: "Leitura do arquivo", estado: "passou", texto: "Leu seu arquivo sem problemas." },
  );

  const parouAntes = () => etapas.some((e) => e.estado === "parou" || e.estado === "fundo");

  etapas.push(
    parouAntes()
      ? { nome: "Filtros eliminatórios", estado: "nao-chegou", texto: "Não chegou aqui." }
      : reprovados.length
        ? { nome: "Filtros eliminatórios", estado: "parou", texto: `Cortado em: ${reprovados.map((f) => f.titulo.replace(/ \(.*\)$/, "")).join(", ")}.` }
        : { nome: "Filtros eliminatórios", estado: "passou", texto: `Passou nos ${ats.filtros.length} filtros.` },
  );

  etapas.push(
    parouAntes()
      ? { nome: "Ranking", estado: "nao-chegou", texto: "Não chegou aqui." }
      : ats.ranking.nota < RANKING_RISCO
        ? { nome: "Ranking", estado: "fundo", texto: `${ats.ranking.nota} pontos. Abaixo de ${RANKING_RISCO}, fica no fim da lista.` }
        : { nome: "Ranking", estado: "passou", texto: `${ats.ranking.nota} pontos. Fica entre os primeiros.` },
  );

  etapas.push(
    parouAntes()
      ? { nome: "Recrutador", estado: "nao-chegou", texto: "Ninguém vai ler." }
      : { nome: "Recrutador", estado: "passou", texto: "Uma pessoa lê seu currículo." },
  );
  return etapas;
}

export function Funil({ ats }: { ats: ResultadoATS }) {
  const etapas = montarEtapas(ats);
  const ultimaAlcancada = etapas.reduce((ult, e, i) => (e.estado === "nao-chegou" ? ult : i), 0);

  return (
    <section className="funil" aria-labelledby="titulo-funil">
      <h2 id="titulo-funil" className="secao-titulo">Onde seu currículo parou</h2>
      <p className="secao-dica">Todo currículo passa por estas etapas antes de chegar a uma pessoa.</p>
      <ol className="funil-etapas" style={{ "--alcance": ultimaAlcancada / (etapas.length - 1) } as React.CSSProperties}>
        <span className="funil-trilho" aria-hidden="true"><span /></span>
        {etapas.map((e, i) => (
          <li key={e.nome} className={`funil-etapa funil-${e.estado}`} style={{ "--atraso": `${120 + i * 110}ms` } as React.CSSProperties}>
            <span className="funil-no" aria-hidden="true">{ICONE[e.estado]}</span>
            <strong>{e.nome}</strong>
            <span className="funil-texto">{e.texto}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
