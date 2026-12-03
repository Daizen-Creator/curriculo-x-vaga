import { formacaoNaLinha, idiomasNaLinha, juntarIdiomas } from "./extratores";
import {
  COMPETENCIAS,
  competenciasNaLinha,
  contarPalavras,
  dividirLinhas,
  normalizar,
  pareceTitulo,
  regexTermo,
} from "./texto";
import type { CompetenciaNoCurriculo, CurriculoAnalisado, Formacao, Idioma, Periodo, SecaoCurriculo } from "./tipos";

export const TITULOS_CURRICULO: Record<SecaoCurriculo, string[]> = {
  experiencia: [
    "experiencia profissional", "experiencias profissionais", "experiencia", "experiencias", "historico profissional",
    "trajetoria profissional", "atuacao profissional", "professional experience", "work experience", "experience",
  ],
  formacao: ["formacao academica", "formacao", "educacao", "escolaridade", "education"],
  habilidades: [
    "habilidades", "competencias", "conhecimentos", "conhecimentos tecnicos", "skills", "hard skills", "soft skills",
    "tecnologias", "stack", "ferramentas",
  ],
  idiomas: ["idiomas", "idioma", "linguas", "languages"],
  cursos: ["cursos", "certificacoes", "certificados", "cursos complementares", "cursos e certificacoes", "certifications"],
  resumo: ["resumo", "resumo profissional", "perfil", "perfil profissional", "objetivo", "objetivo profissional", "sobre mim", "summary", "about"],
  projetos: ["projetos", "projetos pessoais", "portfolio", "projects"],
  contato: ["contato", "contatos", "dados pessoais", "informacoes de contato"],
};

function secaoDoTitulo(linha: string): SecaoCurriculo | null {
  for (const [secao, chaves] of Object.entries(TITULOS_CURRICULO)) {
    if (pareceTitulo(linha, chaves)) return secao as SecaoCurriculo;
  }
  return null;
}

// ---------- Datas e tempo de experiência ----------

const MESES: Record<string, number> = {
  jan: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6, jul: 7,
  ago: 8, aug: 8, set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12,
};
const RE_DATA = String.raw`(?:\d{1,2}\s*/\s*\d{4}|(?:jan|fev|feb|mar|abr|apr|mai|may|jun|jul|ago|aug|set|sep|out|oct|nov|dez|dec)[a-z]*\.?\s*(?:de\s+|/\s*)?\d{4}|\d{4})`;
const RE_ATUAL = String.raw`(?:atualmente|atual|o momento|presente|hoje|current|present|now)`;
const RE_PERIODO = new RegExp(`(?<![0-9/])(${RE_DATA})\\s*(?:-|a|ate|to)\\s*(${RE_DATA}|${RE_ATUAL})(?![a-z0-9])`, "g");

/** Converte uma data em "mês absoluto" (ano * 12 + mês) para facilitar as contas. */
function lerData(texto: string, ehFim: boolean, hoje: Date): number | null {
  const agora = hoje.getFullYear() * 12 + hoje.getMonth() + 1;
  if (new RegExp(`^${RE_ATUAL}$`).test(texto)) return agora;
  const ano = Number(/(\d{4})$/.exec(texto)?.[1]);
  if (!ano || ano < 1960 || ano > hoje.getFullYear() + 1) return null;
  const numerico = /^(\d{1,2})\s*\//.exec(texto);
  const nomeMes = /^([a-z]{3})/.exec(texto);
  let mes = ehFim ? 12 : 1;
  if (numerico) mes = Number(numerico[1]);
  else if (nomeMes && MESES[nomeMes[1]]) mes = MESES[nomeMes[1]];
  if (mes < 1 || mes > 12) return null;
  return Math.min(ano * 12 + mes, agora);
}

export function periodosNaLinha(linhaOriginal: string, hoje = new Date()): Periodo[] {
  const norm = normalizar(linhaOriginal);
  const periodos: Periodo[] = [];
  for (const m of norm.matchAll(RE_PERIODO)) {
    const inicio = lerData(m[1], false, hoje);
    const fim = lerData(m[2], true, hoje);
    // "2019 – 2021" sem mês: o ATS precisa chutar e costuma contar menos tempo.
    const soAno = /^\d{4}$/.test(m[1]) && (/^\d{4}$/.test(m[2]) || new RegExp(`^${RE_ATUAL}$`).test(m[2]));
    if (inicio !== null && fim !== null && fim >= inicio) {
      periodos.push({ inicioMes: inicio, fimMes: fim, trecho: linhaOriginal, soAno });
    }
  }
  return periodos;
}

/** Junta períodos que se sobrepõem ou se encostam em blocos contínuos. */
export function mesclarPeriodos(periodos: Periodo[]): { inicioMes: number; fimMes: number }[] {
  const ordenados = [...periodos].sort((a, b) => a.inicioMes - b.inicioMes);
  const blocos: { inicioMes: number; fimMes: number }[] = [];
  for (const p of ordenados) {
    const ultimo = blocos[blocos.length - 1];
    if (ultimo && p.inicioMes <= ultimo.fimMes + 1) ultimo.fimMes = Math.max(ultimo.fimMes, p.fimMes);
    else blocos.push({ inicioMes: p.inicioMes, fimMes: p.fimMes });
  }
  return blocos;
}

/** Soma os meses trabalhados sem contar duas vezes os períodos que se sobrepõem. */
export function somarMeses(periodos: Periodo[]): number {
  return mesclarPeriodos(periodos).reduce((s, b) => s + b.fimMes - b.inicioMes + 1, 0);
}

/** Intervalos sem trabalho maiores que `minimoMeses` entre uma experiência e outra. */
export function lacunas(periodos: Periodo[], minimoMeses = 6): { meses: number; depoisDe: number }[] {
  const blocos = mesclarPeriodos(periodos);
  const achadas = [];
  for (let i = 1; i < blocos.length; i++) {
    const meses = blocos[i].inicioMes - blocos[i - 1].fimMes - 1;
    if (meses > minimoMeses) achadas.push({ meses, depoisDe: blocos[i - 1].fimMes });
  }
  return achadas;
}

/** Cargo da experiência: o texto antes da data ou do primeiro separador ("Analista · Empresa · 2021"). */
function extrairCargo(linha: string, anterior: string | null): string | null {
  const primeiroTrecho = (t: string) => t.split(/\s[·|•–—-]\s|[·|•]|,/)[0].trim();
  const candidato = primeiroTrecho(linha);
  const ehSoData = /\d{4}/.test(candidato) || !/[\p{L}]{3,}/u.test(candidato);
  const cargo = ehSoData ? (anterior ? primeiroTrecho(anterior) : null) : candidato;
  if (!cargo || /\d{4}/.test(cargo) || cargo.split(/\s+/).length > 8) return null;
  return cargo;
}

// ---------- Localização e dados pessoais ----------

const UFS = "AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO";
/** UF em maiúsculas depois de hífen, barra, vírgula ou parêntese: "São Paulo - SP", "Recife/PE". */
const RE_UF = new RegExp(`(?:[-–/,(]\\s*)(${UFS})(?![A-Za-z])`);

export function detectarUF(texto: string): string | null {
  return RE_UF.exec(texto)?.[1] ?? null;
}

/** Dados que o recrutador não precisa e que abrem espaço para discriminação (e a LGPD pede para evitar). */
const DADOS_SENSIVEIS: [string, string[]][] = [
  ["CPF", ["cpf"]],
  ["RG", ["rg"]],
  ["Estado civil", ["estado civil", "casado", "casada", "solteiro", "solteira", "divorciado", "divorciada"]],
  ["Data de nascimento ou idade", ["data de nascimento", "nascimento", "anos de idade", "idade"]],
  ["Filhos", ["filhos", "tenho um filho", "tenho uma filha"]], // "Filho" sozinho é sobrenome comum
  ["Religião", ["religiao", "catolico", "catolica", "evangelico", "evangelica"]],
];

function detectarDadosSensiveis(textoNorm: string): string[] {
  return DADOS_SENSIVEIS.filter(([, termos]) => termos.some((t) => regexTermo(t).test(textoNorm))).map(([nome]) => nome);
}

/** Termos repetidos demais: parece "encher de palavra-chave" e alguns ATS penalizam. */
function contarRepeticoes(textoNorm: string): { id: string; vezes: number }[] {
  return COMPETENCIAS.map((c) => ({
    id: c.id,
    vezes: c.buscas.reduce((s, b) => s + (textoNorm.match(regexTermo(b.termo, true)) ?? []).length, 0),
  })).filter((r) => r.vezes > 0);
}

// ---------- Contato ----------

const RE_EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const RE_TELEFONE = /(?:\+?55\s*)?\(?\b\d{2}\)?\s*9?\s*\d{4}[\s.-]?\d{4}\b/;
const RE_LINKEDIN = /linkedin\.com\/in\/[\w%-]+/i;

function detectarNome(linhas: string[]): string | null {
  for (const linha of linhas.slice(0, 5)) {
    if (!linha) continue;
    if (secaoDoTitulo(linha)) continue;
    const palavras = linha.split(/\s+/);
    if (palavras.length >= 2 && palavras.length <= 6 && /^[\p{L}\s'.-]+$/u.test(linha)) return linha;
  }
  return null;
}

// ---------- Análise completa ----------

export function analisarCurriculo(texto: string, hoje = new Date()): CurriculoAnalisado {
  const linhas = dividirLinhas(texto);
  const secoesEncontradas = new Set<SecaoCurriculo>();
  const competencias = new Map<string, CompetenciaNoCurriculo>();
  const periodosExperiencia: Periodo[] = [];
  const periodosSemSecao: Periodo[] = [];
  const idiomas: Idioma[] = [];
  let formacao: Formacao | null = null;
  const cargos: string[] = [];
  let anterior: string | null = null;

  let secao: SecaoCurriculo | null = null;
  for (const linha of linhas) {
    if (!linha) continue;
    const novaSecao = secaoDoTitulo(linha);
    if (novaSecao) {
      secao = novaSecao;
      secoesEncontradas.add(novaSecao);
      anterior = null;
      continue;
    }

    const norm = normalizar(linha);
    for (const { id, termo } of competenciasNaLinha(norm)) {
      const item = competencias.get(id) ?? { id, termos: [], trechos: [], secoes: [] };
      if (!item.termos.includes(termo)) item.termos.push(termo);
      if (item.trechos.length < 3 && !item.trechos.includes(linha)) item.trechos.push(linha);
      if (secao && !item.secoes.includes(secao)) item.secoes.push(secao);
      competencias.set(id, item);
    }

    const periodos = periodosNaLinha(linha, hoje);
    if (secao === "experiencia") {
      periodosExperiencia.push(...periodos);
      if (periodos.length) {
        const cargo = extrairCargo(linha, anterior);
        if (cargo && !cargos.includes(cargo)) cargos.push(cargo);
      }
    } else if (secao === null) periodosSemSecao.push(...periodos);
    anterior = linha;

    idiomas.push(...idiomasNaLinha(linha));

    if (secao === "formacao" || secao === null || secao === "cursos") {
      const f = formacaoNaLinha(linha);
      if (f && (!formacao || f.nivel > formacao.nivel)) formacao = f;
    }
  }

  // Sem seção "Experiência" identificada, usamos as datas soltas como melhor palpite.
  const periodos = periodosExperiencia.length ? periodosExperiencia : periodosSemSecao;
  const textoNorm = normalizar(texto);

  return {
    cargos,
    uf: detectarUF(linhas.slice(0, 8).join("\n")) ?? detectarUF(texto),
    dadosSensiveis: detectarDadosSensiveis(textoNorm),
    repeticoes: contarRepeticoes(textoNorm),
    lacunas: lacunas(periodos),
    nome: detectarNome(linhas),
    email: RE_EMAIL.exec(texto)?.[0] ?? null,
    telefone: RE_TELEFONE.exec(texto)?.[0]?.trim() ?? null,
    linkedin: RE_LINKEDIN.exec(texto)?.[0] ?? null,
    secoes: [...secoesEncontradas],
    competencias: [...competencias.values()],
    periodos,
    mesesExperiencia: somarMeses(periodos),
    idiomas: juntarIdiomas(idiomas),
    formacao,
    palavras: contarPalavras(texto),
  };
}
