export type Passo = 1 | 2 | 3;

const NOMES: Record<Passo, string> = { 1: "Currículo", 2: "Vaga", 3: "Resultado" };

type Props = { atual: Passo; liberados: Passo[]; aoIr: (p: Passo) => void };

/** Barra de progresso dos 3 passos. Passos já liberados são clicáveis para voltar. */
export function Progresso({ atual, liberados, aoIr }: Props) {
  return (
    <nav className="progresso" aria-label="Etapas">
      <ol>
        {([1, 2, 3] as Passo[]).map((p) => {
          const estado = p === atual ? "atual" : p < atual ? "feito" : "depois";
          const clicavel = p !== atual && liberados.includes(p);
          return (
            <li key={p} className={`etapa etapa-${estado}`}>
              <button
                type="button"
                onClick={() => aoIr(p)}
                disabled={!clicavel}
                aria-current={p === atual ? "step" : undefined}
              >
                <span className="etapa-numero" aria-hidden="true">{estado === "feito" ? "✓" : p}</span>
                <span className="etapa-nome">{NOMES[p]}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <span className="progresso-trilho" aria-hidden="true">
        <span style={{ transform: `scaleX(${(atual - 1) / 2})` }} />
      </span>
    </nav>
  );
}
