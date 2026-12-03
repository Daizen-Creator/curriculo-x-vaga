import { useRef, useState } from "react";
import type { LayoutPdf } from "../nucleo/ats";
import { Abas } from "./Abas";

export type Pdf = { nome: string; texto: string; layout: LayoutPdf };
export type Modo = "pdf" | "texto";

type Props = {
  modo: Modo;
  aoMudarModo: (m: Modo) => void;
  pdf: Pdf | null;
  aoCarregarPdf: (p: Pdf | null) => void;
  texto: string;
  aoMudarTexto: (t: string) => void;
  aoContinuar: () => void;
  aoUsarExemplo: (qual: "cortado" | "passa") => void;
};

export function PassoCurriculo({ modo, aoMudarModo, pdf, aoCarregarPdf, texto, aoMudarTexto, aoContinuar, aoUsarExemplo }: Props) {
  const [lendo, setLendo] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function aoEscolher(arquivo: File | undefined) {
    if (!arquivo) return;
    setErro(null);
    if (arquivo.type !== "application/pdf" && !arquivo.name.toLowerCase().endsWith(".pdf")) {
      setErro("Esse arquivo não é PDF. Se o currículo está no Word, salve como PDF ou cole o texto na outra aba.");
      return;
    }
    setLendo(true);
    try {
      const { lerPdf } = await import("../nucleo/pdf"); // só carrega quando alguém envia um arquivo
      const lido = await lerPdf(arquivo);
      aoCarregarPdf({ nome: arquivo.name, texto: lido.texto, layout: { ...lido.layout, nomeArquivo: arquivo.name } });
    } catch {
      setErro("Não deu para abrir esse PDF. Ele pode ter senha ou estar corrompido.");
      aoCarregarPdf(null);
    } finally {
      setLendo(false);
    }
  }

  const pronto = modo === "pdf" ? !!pdf : texto.trim().length > 0;

  return (
    <div className="passo-conteudo">
      <header className="passo-cabecalho">
        <span className="selo-privacidade">
          <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
            <path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Z" />
          </svg>
          Seu currículo não sai do navegador
        </span>
        <h1>Seu currículo passa no robô?</h1>
        <p className="subtitulo">
          Antes de uma pessoa ler, um sistema (ATS) filtra os candidatos. Envie seu currículo e descubra o que ele enxerga.
        </p>
      </header>

      <div className="cartao-entrada">
        <div className="cartao-entrada-topo">
          <h2>Seu currículo</h2>
          <Abas
            pequenas
            rotulo="Como enviar o currículo"
            valor={modo}
            aoMudar={aoMudarModo}
            opcoes={[
              { valor: "pdf", rotulo: "PDF" },
              { valor: "texto", rotulo: "Texto" },
            ]}
          />
        </div>

        {modo === "pdf" ? (
          <button
            type="button"
            className={`zona-arquivo${pdf ? " com-arquivo" : ""}${arrastando ? " arrastando" : ""}`}
            onClick={() => input.current?.click()}
            onDragEnter={() => setArrastando(true)}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={() => setArrastando(false)}
            onDrop={(e) => {
              e.preventDefault();
              setArrastando(false);
              aoEscolher(e.dataTransfer.files[0]);
            }}
          >
            {lendo ? (
              <span className="zona-titulo">Lendo o PDF…</span>
            ) : pdf ? (
              <>
                <span className="icone-arquivo icone-arquivo-ok" aria-hidden="true">✓</span>
                <span className="zona-titulo arquivo-nome">{pdf.nome}</span>
                <span className="dica">
                  {pdf.layout.paginas} {pdf.layout.paginas === 1 ? "página" : "páginas"} · clique para trocar
                </span>
              </>
            ) : (
              <>
                <span className="icone-arquivo" aria-hidden="true">PDF</span>
                <span className="zona-titulo">Arraste o PDF ou clique aqui</span>
                <span className="dica">Use o mesmo arquivo que você manda nas candidaturas.</span>
              </>
            )}
          </button>
        ) : (
          <>
            <textarea
              value={texto}
              onChange={(e) => aoMudarTexto(e.target.value)}
              placeholder="Cole o texto do seu currículo…"
              aria-label="Texto do currículo"
              spellCheck={false}
            />
            <p className="dica">Colando o texto, não dá para checar colunas e ícones. Para o teste completo, envie o PDF.</p>
          </>
        )}
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(e) => {
            aoEscolher(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {erro && <p className="erro" role="alert">{erro}</p>}

        <div className="navegacao">
          <span />
          <button type="button" className="botao-principal" disabled={!pronto} onClick={aoContinuar}>
            Continuar
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>

      <div className="exemplos">
        <span>Sem PDF à mão? Veja um exemplo pronto:</span>
        <button type="button" className="botao-secundario" onClick={() => aoUsarExemplo("cortado")}>
          <span className="ponto ponto-erro" aria-hidden="true" />
          Currículo que é cortado
        </button>
        <button type="button" className="botao-secundario" onClick={() => aoUsarExemplo("passa")}>
          <span className="ponto ponto-ok" aria-hidden="true" />
          Currículo que passa
        </button>
      </div>
    </div>
  );
}
