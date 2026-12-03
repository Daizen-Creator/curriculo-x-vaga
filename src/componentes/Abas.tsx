import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

type Opcao<T extends string> = { valor: T; rotulo: ReactNode };

type Props<T extends string> = {
  opcoes: Opcao<T>[];
  valor: T;
  aoMudar: (v: T) => void;
  rotulo: string;
  pequenas?: boolean;
  idPainel?: (v: T) => string;
};

/**
 * Abas acessíveis (setas do teclado, Home/End) com um indicador que desliza até a aba ativa.
 * O indicador anima só transform e largura, que o navegador desenha sem recalcular o layout da página.
 */
export function Abas<T extends string>({ opcoes, valor, aoMudar, rotulo, pequenas, idPainel }: Props<T>) {
  const refs = useRef(new Map<T, HTMLButtonElement>());
  const [indicador, setIndicador] = useState<{ x: number; largura: number } | null>(null);

  useLayoutEffect(() => {
    const medir = () => {
      const el = refs.current.get(valor);
      if (el) setIndicador({ x: el.offsetLeft, largura: el.offsetWidth });
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [valor, opcoes.length]);

  function aoTeclar(e: React.KeyboardEvent, indice: number) {
    const ultimo = opcoes.length - 1;
    const destino =
      e.key === "ArrowRight" ? (indice === ultimo ? 0 : indice + 1)
      : e.key === "ArrowLeft" ? (indice === 0 ? ultimo : indice - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? ultimo
      : null;
    if (destino === null) return;
    e.preventDefault();
    const v = opcoes[destino].valor;
    aoMudar(v);
    refs.current.get(v)?.focus();
  }

  return (
    <div className={pequenas ? "abas abas-pequenas" : "abas"} role="tablist" aria-label={rotulo}>
      {indicador && (
        <span
          className="abas-indicador"
          aria-hidden="true"
          style={{ transform: `translateX(${indicador.x}px)`, width: indicador.largura }}
        />
      )}
      {opcoes.map((o, i) => (
        <button
          key={o.valor}
          ref={(el) => {
            if (el) refs.current.set(o.valor, el);
          }}
          type="button"
          role="tab"
          aria-selected={o.valor === valor}
          aria-controls={idPainel?.(o.valor)}
          tabIndex={o.valor === valor ? 0 : -1}
          onClick={() => aoMudar(o.valor)}
          onKeyDown={(e) => aoTeclar(e, i)}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}
