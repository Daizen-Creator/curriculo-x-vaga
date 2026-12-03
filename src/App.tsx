import { useEffect, useState } from "react";
import { Legal, type PaginaLegal } from "./componentes/Legal";
import { PassoCurriculo, type Modo, type Pdf } from "./componentes/PassoCurriculo";
import { PassoVaga, type InfoVaga } from "./componentes/PassoVaga";
import { Progresso, type Passo } from "./componentes/Progresso";
import { Resultado } from "./componentes/Resultado";
import cvAjustado from "./exemplos/curriculo-ajustado.txt?raw";
import cvProblemas from "./exemplos/curriculo-com-problemas.txt?raw";
import vagaExemplo from "./exemplos/vaga-frontend.txt?raw";
import { analisar, type Analise } from "./nucleo";

export type AnaliseCompleta = Analise & { textoLido: string; veioDePdf: boolean; id: number; infoVaga: InfoVaga };

const VAGA_VAZIA: InfoVaga = { link: "", titulo: null, empresa: null, carregada: false };

function lerPaginaLegal(): PaginaLegal | null {
  const h = window.location.hash.slice(1);
  return h === "privacidade" || h === "termos" ? h : null;
}

export function App() {
  const [passo, setPasso] = useState<Passo>(1);
  const [direcao, setDirecao] = useState<"frente" | "tras">("frente");
  const [modo, setModo] = useState<Modo>("pdf");
  const [pdf, setPdf] = useState<Pdf | null>(null);
  const [textoCv, setTextoCv] = useState("");
  const [textoVaga, setTextoVaga] = useState("");
  const [infoVaga, setInfoVaga] = useState<InfoVaga>(VAGA_VAZIA);
  const [analise, setAnalise] = useState<AnaliseCompleta | null>(null);

  const [legal, setLegal] = useState<PaginaLegal | null>(lerPaginaLegal);

  // O botão "voltar" do navegador anda entre os passos.
  useEffect(() => {
    history.replaceState({ passo: 1 }, "");
    const aoVoltarNoNavegador = (e: PopStateEvent) => {
      if (typeof e.state?.passo !== "number") return; // navegação dos termos (#termos), não de passo
      setDirecao("tras");
      setPasso(e.state.passo as Passo);
    };
    const aoMudarHash = () => {
      setLegal(lerPaginaLegal());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", aoVoltarNoNavegador);
    window.addEventListener("hashchange", aoMudarHash);
    return () => {
      window.removeEventListener("popstate", aoVoltarNoNavegador);
      window.removeEventListener("hashchange", aoMudarHash);
    };
  }, []);

  function irPara(destino: Passo) {
    setDirecao(destino > passo ? "frente" : "tras");
    setPasso(destino);
    history.pushState({ passo: destino }, "");
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduzir ? "auto" : "smooth" });
  }

  function executar(cv: string, vaga: string, layout: Pdf["layout"] | null, info: InfoVaga) {
    setAnalise({ ...analisar(cv, vaga, layout), textoLido: cv, veioDePdf: layout !== null, id: Date.now(), infoVaga: info });
    irPara(3);
  }

  function usarExemplo(qual: "cortado" | "passa") {
    const cv = (qual === "cortado" ? cvProblemas : cvAjustado).trim();
    const info = VAGA_VAZIA;
    setModo("texto");
    setPdf(null);
    setTextoCv(cv);
    setTextoVaga(vagaExemplo.trim());
    setInfoVaga(info);
    executar(cv, vagaExemplo, null, info);
  }

  function novoTeste() {
    setAnalise(null);
    setPdf(null);
    setTextoCv("");
    setTextoVaga("");
    setInfoVaga(VAGA_VAZIA);
    setModo("pdf");
    irPara(1);
  }

  const temCv = modo === "pdf" ? !!pdf : textoCv.trim().length > 0;
  const liberados: Passo[] = [1, ...(temCv ? [2 as Passo] : []), ...(analise ? [3 as Passo] : [])];

  return (
    <div className="pagina">
      <div className="barra-topo">
        <span className="marca">
          <span className="marca-icone" aria-hidden="true">✓</span>
          Currículo x Vaga
        </span>
        {!legal && <Progresso atual={passo} liberados={liberados} aoIr={irPara} />}
      </div>

      {legal ? (
        <main key={legal} className="passo passo-frente">
          <Legal pagina={legal} />
        </main>
      ) : (
      <main key={passo} className={`passo passo-${direcao}`}>
        {passo === 1 && (
          <PassoCurriculo
            modo={modo}
            aoMudarModo={setModo}
            pdf={pdf}
            aoCarregarPdf={setPdf}
            texto={textoCv}
            aoMudarTexto={setTextoCv}
            aoContinuar={() => irPara(2)}
            aoUsarExemplo={usarExemplo}
          />
        )}
        {passo === 2 && (
          <PassoVaga
            texto={textoVaga}
            aoMudarTexto={setTextoVaga}
            info={infoVaga}
            aoMudarInfo={setInfoVaga}
            aoVoltar={() => irPara(1)}
            aoTestar={() =>
              executar(modo === "pdf" ? pdf?.texto ?? "" : textoCv, textoVaga, modo === "pdf" ? pdf?.layout ?? null : null, infoVaga)
            }
          />
        )}
        {passo === 3 && analise && (
          <Resultado key={analise.id} analise={analise} aoAjustar={() => irPara(2)} aoNovoTeste={novoTeste} />
        )}
      </main>
      )}

      <footer className="rodape">
        <p>
          Isto é uma simulação. Cada empresa configura o próprio ATS, então nenhum teste reproduz um sistema específico.
          As regras e os pesos estão no código, abertos para quem quiser conferir.
        </p>
        <p className="rodape-links">
          <a href="#termos">Termos de uso</a>
          <span aria-hidden="true">·</span>
          <a href="#privacidade">Privacidade</a>
          <span aria-hidden="true">·</span>
          <a href="https://github.com/Daizen-Creator" target="_blank" rel="noopener noreferrer">Feito por Daniel Santos Ciriaco</a>
        </p>
      </footer>
    </div>
  );
}
