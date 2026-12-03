import { useEffect, useId, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { AnaliseCompleta } from "../App";
import {
  CONFIG_PADRAO,
  RANKING_RISCO,
  simularATS,
  type ConfigATS,
  type ResultadoATS,
  type Status,
  type Veredito,
  type Verificacao,
} from "../nucleo/ats";
import type { ItemComparado, Sugestao } from "../nucleo/comparar";
import { Funil } from "./Funil";

const VEREDITOS: Record<Veredito, { titulo: string; frase: string; icone: string }> = {
  descartado: { titulo: "Cortado pelo ATS", frase: "O sistema tiraria você do processo antes de alguém ler.", icone: "✕" },
  risco: { titulo: "Passa, mas fica no fundo", frase: "Você não é eliminado, só que outros currículos aparecem antes.", icone: "!" },
  aprovado: { titulo: "Passa no ATS", frase: "Seu currículo chega até uma pessoa.", icone: "✓" },
};

const SIMBOLO: Record<Status, string> = { ok: "✓", alerta: "!", erro: "✕" };
const atraso = (i: number) => ({ "--atraso": `${i * 50}ms` }) as CSSProperties;

type Props = { analise: AnaliseCompleta; aoAjustar: () => void; aoNovoTeste: () => void };

export function Resultado({ analise, aoAjustar, aoNovoTeste }: Props) {
  const [config, setConfig] = useState<ConfigATS>(CONFIG_PADRAO);
  // O "brinque de recrutador" refaz só a simulação, que é instantânea.
  const ats = useMemo(
    () => simularATS(analise.curriculo, analise.comparacao, analise.vaga, analise.layout, config),
    [analise, config],
  );
  const v = VEREDITOS[ats.veredito];
  const { carregada } = analise.infoVaga;
  const titulo = (carregada && analise.infoVaga.titulo) || analise.vaga.titulo;
  const empresa = carregada ? analise.infoVaga.empresa : null;

  return (
    <div className="resultado">
      {/* 1. O veredito, em uma frase */}
      <section className={`veredito veredito-${ats.veredito}`} aria-live="polite">
        <div className="veredito-texto">
          <p className="rotulo entra" style={atraso(0)}>
            Simulação de ATS
            {titulo && (
              <>
                {" · "}
                {carregada && analise.infoVaga.link ? (
                  <a href={analise.infoVaga.link} target="_blank" rel="noopener noreferrer">
                    {titulo}{empresa ? ` · ${empresa}` : ""} ↗
                  </a>
                ) : (
                  titulo
                )}
              </>
            )}
          </p>
          <h1 className="veredito-titulo entra" style={atraso(1)}>
            <span className="veredito-icone" aria-hidden="true">{v.icone}</span>
            {v.titulo}
          </h1>
          <p className="veredito-frase entra" style={atraso(2)}>{v.frase}</p>
          <p className="veredito-glossario entra" style={atraso(3)}>
            <strong>ATS</strong> é o sistema que as empresas usam para filtrar currículos automaticamente, antes de qualquer pessoa ler.
          </p>
          <div className="veredito-acoes entra" style={atraso(4)}>
            <button type="button" className="botao-secundario" onClick={aoAjustar}>← Trocar a vaga</button>
            <button type="button" className="botao-fantasma" onClick={aoNovoTeste}>Começar de novo</button>
          </div>
        </div>
        <div className="veredito-anel entra" style={atraso(1)}>
          <Anel valor={ats.ranking.nota} limite={RANKING_RISCO} />
          <p>pontos no ranking</p>
        </div>
      </section>

      {/* 2. Onde parou */}
      <div className="entra" style={atraso(5)}>
        <Funil ats={ats} />
      </div>

      {/* 3. O que fazer */}
      <Acoes sugestoes={analise.comparacao.sugestoes} ats={ats} />

      {/* 4. Palavras-chave + brincar de recrutador */}
      <PalavrasChave ats={ats} config={config} aoMudarConfig={setConfig} />

      {/* 5. Detalhes para quem quer conferir */}
      <Recolhivel titulo="Ver detalhes técnicos" subtitulo="Ficha que o sistema preencheu, leitura do arquivo, pontuação e o texto lido">
        <Detalhes analise={analise} ats={ats} />
      </Recolhivel>
    </div>
  );
}

// ---------- O que fazer agora ----------

const ROTULO_IMPACTO: Record<Sugestao["impacto"], string> = { alto: "Mais importante", medio: "Ajuda bastante", baixo: "Extra" };

function Acoes({ sugestoes, ats }: { sugestoes: Sugestao[]; ats: ResultadoATS }) {
  // Problemas de formato e pontos de atenção viram uma ação só, para não afogar a pessoa em cartões.
  const formato = [...ats.leitura, ...ats.avisos].filter((x) => x.status !== "ok");
  const acoes: Sugestao[] = [...sugestoes];
  if (formato.length) {
    acoes.splice(sugestoes.filter((s) => s.impacto === "alto").length, 0, {
      impacto: formato.some((f) => f.status === "erro") ? "alto" : "medio",
      titulo: formato.length === 1 ? "1 ajuste no formato" : `${formato.length} ajustes no formato`,
      texto: "Coisas que atrapalham a leitura do sistema ou pesam contra você.",
      itens: formato.map((f) => `${f.titulo}: ${f.detalhe}`),
    });
  }

  return (
    <section className="secao entra" style={atraso(6)} aria-labelledby="titulo-acoes">
      <h2 id="titulo-acoes" className="secao-titulo">O que fazer agora</h2>
      <p className="secao-dica">Em ordem do que mais muda o resultado.</p>
      {acoes.length ? (
        <ol className="acoes">
          {acoes.map((a, i) => (
            <li key={a.titulo} className={`acao acao-${a.impacto}`} style={atraso(i)}>
              <span className="acao-numero" aria-hidden="true">{i + 1}</span>
              <div className="acao-corpo">
                <span className="acao-impacto">{ROTULO_IMPACTO[a.impacto]}</span>
                <h3>{a.titulo}</h3>
                <p>{a.texto}</p>
                {a.itens && a.itens.length > 0 && (
                  a.itens.some((t) => t.length > 40) ? (
                    <ul className="acao-lista">
                      {a.itens.map((t) => <li key={t}>{t}</li>)}
                    </ul>
                  ) : (
                    <div className="chips">
                      {a.itens.map((t) => <span key={t} className={`chip chip-${a.impacto === "alto" ? "erro" : a.impacto === "medio" ? "alerta" : "neutro"}`}>{t}</span>)}
                    </div>
                  )
                )}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="vazio-ok">Nada a ajustar para esta vaga. Pode mandar.</p>
      )}
    </section>
  );
}

// ---------- Palavras-chave ----------

function PalavrasChave({ ats, config, aoMudarConfig }: { ats: ResultadoATS; config: ConfigATS; aoMudarConfig: (c: ConfigATS) => void }) {
  const pc = ats.palavrasChave;
  const filtroPalavras = ats.filtros.find((f) => f.id === "palavras-chave");
  return (
    <section className="secao entra" style={atraso(7)} aria-labelledby="titulo-palavras">
      <h2 id="titulo-palavras" className="secao-titulo">As palavras da vaga no seu currículo</h2>
      <p className="secao-dica">O ATS procura no seu currículo as palavras que a vaga pede. É assim que ele decide quem passa.</p>

      <div className="palavras">
        <ColunaPalavras titulo="Você tem" itens={pc.exatas} tipo="ok" vazio="Nenhuma ainda." />
        <ColunaPalavras titulo="Tem, mas escreveu diferente" itens={pc.parciais} tipo="alerta" vazio="Nenhuma. Ótimo." />
        <ColunaPalavras titulo="Falta" itens={pc.ausentes} tipo="erro" vazio="Nenhuma. Ótimo." />
      </div>

      <div className="recrutador">
        <div className="recrutador-texto">
          <h3>Brinque de recrutador</h3>
          <p className="dica">
            Quem recruta escolhe quanto das palavras exigir. Arraste e veja se você passaria numa vaga mais exigente.
          </p>
        </div>
        <div className="recrutador-controles">
          <label className="controle">
            <span>
              Exigir <strong className="numero">{config.corte}%</strong> das palavras obrigatórias
            </span>
            <input
              type="range"
              min={30}
              max={90}
              step={5}
              value={config.corte}
              onChange={(e) => aoMudarConfig({ ...config, corte: Number(e.target.value) })}
            />
          </label>
          <label className="controle controle-linha">
            <input
              type="checkbox"
              role="switch"
              checked={config.exigirTermoExato}
              onChange={(e) => aoMudarConfig({ ...config, exigirTermoExato: e.target.checked })}
            />
            <span className="interruptor" aria-hidden="true" />
            <span>Só vale a palavra exatamente igual à da vaga</span>
          </label>
          {pc.nota !== null && filtroPalavras && (
            <>
              <div className="barra" role="img" aria-label={`Você tem ${pc.nota}%. O corte está em ${config.corte}%.`}>
                <div className={`barra-preenchida ${filtroPalavras.passou ? "barra-ok" : "barra-erro"}`} style={{ transform: `scaleX(${pc.nota / 100})` }} />
                <div className="barra-corte" style={{ left: `${config.corte}%` }} />
                <span className="barra-valor numero">você tem {pc.nota}%</span>
              </div>
              <p className={`recrutador-veredito ${filtroPalavras.passou ? "texto-ok" : "texto-erro"}`} aria-live="polite">
                {filtroPalavras.passou ? "✓ Com esse corte, você passa." : "✕ Com esse corte, você é cortado."}
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function ColunaPalavras({ titulo, itens, tipo, vazio }: { titulo: string; itens: string[]; tipo: Status; vazio: string }) {
  return (
    <div className={`palavras-coluna palavras-${tipo}`}>
      <p className="palavras-titulo">
        <span className="ponto-status" aria-hidden="true" />
        {titulo} <span className="numero">{itens.length}</span>
      </p>
      {itens.length ? (
        <div className="chips">
          {itens.map((i) => <span key={i} className={`chip chip-${tipo}`}>{i}</span>)}
        </div>
      ) : (
        <p className="dica">{vazio}</p>
      )}
    </div>
  );
}

// ---------- Detalhes ----------

function Recolhivel({ titulo, subtitulo, children }: { titulo: string; subtitulo: string; children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  return (
    <section className={`recolhivel${aberto ? " aberto" : ""}`}>
      <button type="button" className="recolhivel-botao" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto(!aberto)}>
        <span>
          <strong>{titulo}</strong>
          <span className="dica">{subtitulo}</span>
        </span>
        <span className="recolhivel-seta" aria-hidden="true">⌄</span>
      </button>
      {/* grid 0fr → 1fr anima a altura sem precisar medir o conteúdo */}
      <div className="recolhivel-corpo" id={id} inert={!aberto}>
        <div>{children}</div>
      </div>
    </section>
  );
}

function Detalhes({ analise, ats }: { analise: AnaliseCompleta; ats: ResultadoATS }) {
  const obrig = analise.comparacao.itens.filter((i) => i.prioridade === "obrigatorio");
  const desej = analise.comparacao.itens.filter((i) => i.prioridade === "desejavel");
  return (
    <div className="grade detalhes">
      <div className="cartao">
        <h3>Ficha que o sistema preencheu</h3>
        <p className="dica">É o que o recrutador vê na tela. Campo vazio é informação que o ATS não achou.</p>
        <dl className="ficha">
          {ats.ficha.map((c) => (
            <div key={c.campo}>
              <dt>{c.campo}</dt>
              <dd className={c.valor ? "" : "vazio"}>{c.valor ?? "não encontrado"}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="cartao">
        <h3>Como a pontuação foi calculada</h3>
        <p className="dica">{ats.ranking.nota} de 100. Cada parte vale um pedaço da nota.</p>
        <ul className="partes">
          {ats.ranking.partes.map((p) => (
            <li key={p.nome}>
              <span>{p.nome} <span className="peso">vale {p.peso}%</span></span>
              <span className="parte-barra" aria-hidden="true"><span style={{ transform: `scaleX(${p.valor})` }} /></span>
              <span className="numero">{Math.round(p.valor * 100)}%</span>
            </li>
          ))}
        </ul>
        <h3 className="subtitulo-cartao">Leitura do arquivo</h3>
        <ListaVerificacao itens={ats.leitura} />
      </div>

      <TabelaItens titulo="Requisitos obrigatórios da vaga" itens={obrig} />
      <TabelaItens titulo="Diferenciais da vaga" itens={desej} />

      <div className="cartao largo">
        <h3>O texto na ordem em que o sistema leu</h3>
        <p className="dica">
          {analise.veioDePdf
            ? "Frases misturadas ou fora de ordem aqui significam que o ATS também se perdeu. Colunas e tabelas são os culpados de sempre."
            : "Este é o texto que você colou. Envie o PDF para ver como o arquivo é lido de verdade."}
        </p>
        <pre className="texto-bruto">{analise.textoLido || "(nenhum texto encontrado)"}</pre>
      </div>
    </div>
  );
}

function ListaVerificacao({ itens }: { itens: Verificacao[] }) {
  return (
    <ul className="lista-verificacao">
      {itens.map((l) => (
        <li key={l.id} className={l.status}>
          <span className="icone" aria-label={l.status === "ok" ? "ok" : l.status === "alerta" ? "atenção" : "problema"}>{SIMBOLO[l.status]}</span>
          <div>
            <strong>{l.titulo}</strong>
            <p>{l.detalhe}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

const STATUS_ITEM: Record<ItemComparado["status"], { texto: string; classe: Status }> = {
  exato: { texto: "Tem", classe: "ok" },
  sinonimo: { texto: "Escrito diferente", classe: "alerta" },
  faltando: { texto: "Falta", classe: "erro" },
};

function TabelaItens({ titulo, itens }: { titulo: string; itens: ItemComparado[] }) {
  if (!itens.length) return null;
  return (
    <div className="cartao largo">
      <h3>{titulo}</h3>
      <div className="rolagem">
        <table className="tabela-itens">
          <thead>
            <tr><th>O que a vaga pede</th><th>Situação</th><th>Onde aparece no seu currículo</th></tr>
          </thead>
          <tbody>
            {itens.map((i) => {
              const s = STATUS_ITEM[i.status];
              return (
                <tr key={i.id}>
                  <td>
                    <strong>{i.nome}</strong>
                    <small className="trecho" title={i.trechoVaga}>Na vaga: “{i.trechoVaga}”</small>
                  </td>
                  <td><span className={`chip chip-${s.classe}`}>{s.texto}</span></td>
                  <td className="trecho-cv">{i.trechoCurriculo ? `“${i.trechoCurriculo}”` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------- Anel ----------

function Anel({ valor, limite }: { valor: number; limite: number }) {
  const raio = 52;
  const circ = 2 * Math.PI * raio;
  const [mostrado, setMostrado] = useState(0); // começa vazio e enche, para a transição acontecer
  useEffect(() => {
    const id = requestAnimationFrame(() => setMostrado(valor));
    return () => cancelAnimationFrame(id);
  }, [valor]);
  const classe = valor >= limite ? "ok" : valor >= limite - 20 ? "alerta" : "erro";
  return (
    <div className={`anel anel-${classe}`} role="img" aria-label={`${valor} de 100 pontos`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="anel-trilho" cx="60" cy="60" r={raio} />
        <circle className="anel-valor" cx="60" cy="60" r={raio} strokeDasharray={circ} strokeDashoffset={circ * (1 - mostrado / 100)} />
      </svg>
      <span className="anel-numero numero">
        {valor}
        <small>/100</small>
      </span>
    </div>
  );
}
