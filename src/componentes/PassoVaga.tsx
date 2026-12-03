import { useState } from "react";

/** `carregada` só fica verdadeiro quando a busca deu certo: aí o link aparece no resultado. */
export type InfoVaga = { link: string; titulo: string | null; empresa: string | null; carregada: boolean };

type Props = {
  texto: string;
  aoMudarTexto: (t: string) => void;
  info: InfoVaga;
  aoMudarInfo: (i: InfoVaga) => void;
  aoVoltar: () => void;
  aoTestar: () => void;
};

/** Hospedagens só estáticas (GitHub Pages) não têm o servidor da busca. O build avisa com VITE_SEM_API=true. */
const TEM_API = import.meta.env.VITE_SEM_API !== "true";

type Estado ={ tipo: "parado" } | { tipo: "buscando" } | { tipo: "ok"; fonte: string } | { tipo: "erro"; mensagem: string };

export function PassoVaga({ texto, aoMudarTexto, info, aoMudarInfo, aoVoltar, aoTestar }: Props) {
  const [estado, setEstado] = useState<Estado>({ tipo: "parado" });

  async function buscar(e: React.FormEvent) {
    e.preventDefault();
    const link = info.link.trim();
    if (!link) return;
    setEstado({ tipo: "buscando" });
    try {
      // Só o link da vaga vai para o servidor. O currículo continua no navegador.
      const resposta = await fetch(`${import.meta.env.BASE_URL}api/vaga`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: link }),
      });
      const dados = await resposta.json();
      if (!resposta.ok) throw new Error(dados.erro ?? "Não deu para buscar essa vaga.");
      aoMudarTexto(dados.texto);
      aoMudarInfo({ link: dados.url ?? link, titulo: dados.titulo, empresa: dados.empresa, carregada: true });
      setEstado({ tipo: "ok", fonte: new URL(dados.url ?? link).hostname.replace(/^www\./, "") });
    } catch (erro) {
      setEstado({
        tipo: "erro",
        mensagem: erro instanceof Error && erro.message !== "Failed to fetch" ? erro.message : "Sem conexão com o servidor. Cole o texto da vaga.",
      });
    }
  }

  return (
    <div className="passo-conteudo">
      <header className="passo-cabecalho">
        <h1>Agora, a vaga</h1>
        <p className="subtitulo">
          {TEM_API
            ? "Cole o link e a gente busca a descrição. Se o site não deixar, é só colar o texto."
            : "Abra a vaga, copie a descrição inteira (com requisitos e diferenciais) e cole aqui."}
        </p>
      </header>

      <div className="cartao-entrada">
        {TEM_API && (
        <>
        <form className="campo-link" onSubmit={buscar}>
          <label htmlFor="link-vaga">Link da vaga</label>
          <div className="campo-link-linha">
            <input
              id="link-vaga"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://empresa.gupy.io/jobs/…"
              value={info.link}
              onChange={(e) => {
                aoMudarInfo({ link: e.target.value, titulo: null, empresa: null, carregada: false });
                setEstado({ tipo: "parado" });
              }}
            />
            <button type="submit" className="botao-secundario" disabled={!info.link.trim() || estado.tipo === "buscando"}>
              {estado.tipo === "buscando" ? "Buscando…" : "Buscar vaga"}
            </button>
          </div>
          <p className="dica" aria-live="polite">
            {estado.tipo === "ok" && (
              <span className="status-ok">
                ✓ Vaga carregada de {estado.fonte}
                {info.titulo ? `: ${info.titulo}` : ""}
                {info.empresa ? ` · ${info.empresa}` : ""}. Confira o texto abaixo.
              </span>
            )}
            {estado.tipo === "erro" && <span className="erro">{estado.mensagem}</span>}
            {(estado.tipo === "parado" || estado.tipo === "buscando") && "Funciona com Gupy, Vagas.com, Indeed e sites de carreira. O LinkedIn costuma pedir login."}
          </p>
        </form>

        <div className="divisor"><span>ou cole o texto</span></div>
        </>
        )}

        <textarea
          value={texto}
          onChange={(e) => aoMudarTexto(e.target.value)}
          placeholder="Cole a descrição inteira da vaga, com requisitos e diferenciais…"
          aria-label="Descrição da vaga"
          spellCheck={false}
        />

        <div className="navegacao">
          <button type="button" className="botao-fantasma" onClick={aoVoltar}>
            <span aria-hidden="true">←</span> Voltar
          </button>
          <button type="button" className="botao-principal" disabled={!texto.trim()} onClick={aoTestar}>
            Testar no ATS
          </button>
        </div>
      </div>
    </div>
  );
}
