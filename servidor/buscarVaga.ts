/**
 * Busca o texto de uma vaga a partir do link.
 *
 * Roda no servidor (função da Vercel ou o servidor de desenvolvimento do Vite) porque o navegador
 * não pode ler páginas de outros sites. Só o link da vaga passa por aqui. O currículo nunca sai do navegador.
 *
 * Estratégia:
 *   1. Dados estruturados (JSON-LD "JobPosting"), que Gupy, LinkedIn, Indeed, Vagas.com e outros publicam para o Google.
 *   2. Se não houver, o texto principal da página.
 */
import { lookup } from "node:dns/promises";
import { isIP, isIPv4 } from "node:net";

export type VagaBuscada = {
  titulo: string | null;
  empresa: string | null;
  local: string | null;
  texto: string;
  fonte: "estruturado" | "pagina";
  url: string;
};

export class ErroBusca extends Error {
  constructor(mensagem: string, readonly status = 400) {
    super(mensagem);
  }
}

const LIMITE_BYTES = 3_000_000;
const TEMPO_LIMITE_MS = 8000;
const MAX_REDIRECIONAMENTOS = 4;
const LIMITE_TEXTO = 20_000;

// ---------- Segurança: só sites públicos ----------

/** IPs internos não podem ser buscados: impede usar o servidor para espiar redes privadas (SSRF). */
export function ipPrivado(ip: string): boolean {
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:") && isIPv4(v.slice(7))) return ipPrivado(v.slice(7));
  if (isIPv4(v)) {
    const [a, b] = v.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  return v === "::" || v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("ff");
}

export async function validarUrl(bruta: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(bruta.trim());
  } catch {
    throw new ErroBusca("Esse link não parece válido. Copie o endereço completo, começando com https://.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new ErroBusca("Use um link que comece com https://.");
  if (url.username || url.password) throw new ErroBusca("Links com usuário e senha não são aceitos.");
  if (url.port && url.port !== "80" && url.port !== "443") throw new ErroBusca("Esse endereço não é permitido.");

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || /\.(localhost|local|internal|lan|home)$/.test(host) || !host.includes(".") && !isIP(host)) {
    throw new ErroBusca("Esse endereço não é permitido.");
  }

  let enderecos: string[];
  if (isIP(host)) enderecos = [host];
  else {
    try {
      enderecos = (await lookup(host, { all: true })).map((e) => e.address);
    } catch {
      throw new ErroBusca("Não encontramos esse site. Confira o link.");
    }
  }
  if (!enderecos.length || enderecos.some(ipPrivado)) throw new ErroBusca("Esse endereço não é permitido.");
  return url;
}

// ---------- Download ----------

async function baixarHtml(inicial: URL): Promise<{ html: string; url: URL }> {
  let url = inicial;
  for (let i = 0; i <= MAX_REDIRECIONAMENTOS; i++) {
    let resposta: Response;
    try {
      resposta = await fetch(url, {
        redirect: "manual", // cada redirecionamento é validado de novo
        signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; CurriculoXVaga/0.1; +https://github.com/Daizen-Creator)",
          accept: "text/html,application/xhtml+xml",
          "accept-language": "pt-BR,pt;q=0.9,en;q=0.6",
        },
      });
    } catch {
      throw new ErroBusca("O site da vaga demorou demais ou recusou a conexão. Cole o texto da vaga.", 502);
    }

    if (resposta.status >= 300 && resposta.status < 400) {
      const destino = resposta.headers.get("location");
      if (!destino) break;
      url = await validarUrl(new URL(destino, url).toString());
      continue;
    }
    if (resposta.status === 401 || resposta.status === 403 || resposta.status === 429 || resposta.status === 999) {
      throw new ErroBusca("Esse site bloqueia leitura automática. Abra a vaga, copie o texto e cole abaixo.", 502);
    }
    if (!resposta.ok) throw new ErroBusca(`O site respondeu com erro (${resposta.status}). Confira se a vaga ainda está aberta.`, 502);
    const tipo = resposta.headers.get("content-type") ?? "";
    if (!/html|xml/i.test(tipo)) throw new ErroBusca("Esse link não leva a uma página de vaga.");

    const html = await lerComLimite(resposta);
    return { html, url };
  }
  throw new ErroBusca("O link redireciona demais. Abra a vaga e copie o texto.", 502);
}

async function lerComLimite(resposta: Response): Promise<string> {
  const leitor = resposta.body?.getReader();
  if (!leitor) return "";
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > LIMITE_BYTES) {
      await leitor.cancel();
      break; // o começo da página já basta
    }
    partes.push(value);
  }
  return new TextDecoder("utf-8").decode(Buffer.concat(partes));
}

// ---------- HTML para texto ----------

const ENTIDADES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", bull: "•", middot: "·",
  laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", ordm: "º", ordf: "ª", deg: "°",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú",
  atilde: "ã", otilde: "õ", Atilde: "Ã", Otilde: "Õ", acirc: "â", ecirc: "ê", ocirc: "ô", Acirc: "Â", Ecirc: "Ê", Ocirc: "Ô",
  agrave: "à", Agrave: "À", ccedil: "ç", Ccedil: "Ç", uuml: "ü", ntilde: "ñ",
};

export function decodificarEntidades(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (inteiro, nome: string) => {
    if (nome[0] === "#") {
      const codigo = nome[1].toLowerCase() === "x" ? parseInt(nome.slice(2), 16) : parseInt(nome.slice(1), 10);
      return Number.isFinite(codigo) && codigo > 0 && codigo < 0x110000 ? String.fromCodePoint(codigo) : inteiro;
    }
    return ENTIDADES[nome] ?? inteiro;
  });
}

export function htmlParaTexto(html: string): string {
  return decodificarEntidades(
    html
      .replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<li[^>]*>/gi, "\n- ")
      .replace(/<\/(p|div|h[1-6]|ul|ol|tr|section|article|header|footer|blockquote)>/gi, "\n")
      .replace(/<(h[1-6]|p|ul|ol)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .split("\n")
    .map((l) => l.replace(/[ \t ]+/g, " ").trim())
    .join("\n")
    .replace(/\n{2,}(?=- )/g, "\n") // itens de lista ficam juntos
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ---------- Extração ----------

type Objeto = Record<string, unknown>;

function* percorrer(no: unknown): Generator<Objeto> {
  if (Array.isArray(no)) for (const item of no) yield* percorrer(item);
  else if (no && typeof no === "object") {
    yield no as Objeto;
    for (const valor of Object.values(no)) if (valor && typeof valor === "object") yield* percorrer(valor);
  }
}

const ehTipo = (o: Objeto, tipo: string) => {
  const t = o["@type"];
  return t === tipo || (Array.isArray(t) && t.includes(tipo));
};

const texto = (v: unknown): string | null => (typeof v === "string" && v.trim() ? decodificarEntidades(v.trim()) : null);

function localDaVaga(vaga: Objeto): string | null {
  if (vaga.jobLocationType === "TELECOMMUTE") return "Remoto";
  for (const o of percorrer(vaga.jobLocation)) {
    const endereco = (o.address ?? o) as Objeto;
    const partes = [texto(endereco.addressLocality), texto(endereco.addressRegion)].filter(Boolean);
    if (partes.length) return partes.join(" - ");
  }
  return null;
}

function extrairEstruturado(html: string): Omit<VagaBuscada, "url"> | null {
  const blocos = html.matchAll(/<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const [, conteudo] of blocos) {
    let dados: unknown;
    try {
      dados = JSON.parse(conteudo.trim());
    } catch {
      continue;
    }
    for (const o of percorrer(dados)) {
      if (!ehTipo(o, "JobPosting")) continue;
      const descricaoHtml = texto(o.description) ?? "";
      // Algumas páginas mandam o HTML da descrição já "escapado" (&lt;p&gt;).
      const descricao = htmlParaTexto(decodificarEntidades(descricaoHtml));
      if (descricao.length < 80) continue;
      const titulo = texto(o.title);
      const org = o.hiringOrganization as Objeto | string | undefined;
      const empresa = typeof org === "string" ? texto(org) : texto(org?.name);
      const local = localDaVaga(o);
      const tipo = [o.employmentType].flat().filter((t): t is string => typeof t === "string");
      const cabecalho = [
        titulo,
        empresa && `Empresa: ${empresa}`,
        local && (local === "Remoto" ? "Modelo: remoto" : `Local: ${local}`),
        tipo.length ? `Contratação: ${tipo.join(", ").toLowerCase().replace(/_/g, " ")}` : null,
      ].filter(Boolean);
      return { titulo, empresa, local, texto: [...cabecalho, "", descricao].join("\n").trim(), fonte: "estruturado" };
    }
  }
  return null;
}

function meta(html: string, propriedade: string): string | null {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${propriedade}["'][^>]*content=["']([^"']*)["']`, "i");
  return texto(re.exec(html)?.[1]);
}

function extrairPagina(html: string): Omit<VagaBuscada, "url"> | null {
  const titulo = meta(html, "og:title") ?? texto(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]);
  const semRuido = html
    .replace(/<(nav|header|footer|form|aside|button|select)[\s\S]*?<\/\1>/gi, " ")
    // Links são menus, "vagas relacionadas" e rodapés. Uma descrição de vaga quase nunca depende deles,
    // e deixá-los cria requisitos falsos ("Vagas de Desenvolvedor PHP" vira "PHP").
    .replace(/<a\b[\s\S]*?<\/a>/gi, " ");
  const principal = /<main[\s\S]*?<\/main>/i.exec(semRuido)?.[0] ?? /<article[\s\S]*?<\/article>/i.exec(semRuido)?.[0] ?? semRuido;
  const corpo = htmlParaTexto(principal);
  if (corpo.length < 200) return null;
  return { titulo, empresa: null, local: null, texto: [titulo, "", corpo].filter((x) => x !== null).join("\n").trim(), fonte: "pagina" };
}

/** Extrai a vaga de um HTML já baixado. Separado do download para dar para testar sem internet. */
export function extrairVaga(html: string, url: string): VagaBuscada {
  const achada = extrairEstruturado(html) ?? extrairPagina(html);
  if (!achada) {
    const linkedin = /(^|\.)linkedin\.com$/i.test(new URL(url).hostname);
    throw new ErroBusca(
      linkedin
        ? "O LinkedIn pediu login e não mostrou a vaga. Abra a vaga, copie a descrição e cole abaixo."
        : "Não achamos a descrição da vaga nessa página. Copie o texto e cole abaixo.",
      422,
    );
  }
  return { ...achada, texto: achada.texto.slice(0, LIMITE_TEXTO), url };
}

export async function buscarVaga(link: string): Promise<VagaBuscada> {
  const url = await validarUrl(link);
  const { html, url: final } = await baixarHtml(url);
  return extrairVaga(html, final.toString());
}
