import { detectarUF } from "./curriculo";
import { formacaoNaLinha, idiomasNaLinha, indicaCursando, juntarIdiomas } from "./extratores";
import {
  competenciaPorId,
  competenciasNaLinha,
  contemAlgum,
  dividirLinhas,
  normalizar,
  pareceTitulo,
} from "./texto";
import type { Prioridade, RequisitoCompetencia, VagaAnalisada } from "./tipos";

type SecaoVaga = "geral" | "obrigatorio" | "desejavel" | "responsabilidades" | "ignorar";

const TITULOS_SECAO: Record<Exclude<SecaoVaga, "geral">, string[]> = {
  obrigatorio: [
    "requisitos", "requisitos obrigatorios", "pre-requisitos", "pre requisitos", "qualificacoes", "requirements",
    "o que esperamos", "o que buscamos", "o que procuramos", "o que voce precisa", "voce precisa ter", "must have",
    "exigencias", "perfil", "perfil desejado", "conhecimentos necessarios", "competencias tecnicas", "habilidades necessarias",
  ],
  desejavel: [
    "diferenciais", "diferencial", "desejavel", "desejaveis", "requisitos desejaveis", "sera um plus", "sera um diferencial",
    "nice to have", "bonus", "pontos extras", "seria legal", "conhecimentos desejaveis",
  ],
  responsabilidades: [
    "responsabilidades", "atividades", "atribuicoes", "o que voce vai fazer", "o que voce ira fazer", "dia a dia",
    "no seu dia a dia", "principais atividades", "descricao da vaga", "sobre a vaga", "desafios", "seus desafios",
  ],
  ignorar: [
    "beneficios", "o que oferecemos", "oferecemos", "sobre a empresa", "sobre nos", "quem somos", "remuneracao",
    "etapas do processo", "processo seletivo", "local de trabalho", "informacoes adicionais", "salario",
  ],
};

const SINAIS_DESEJAVEL = ["desejavel", "diferencial", "diferenciais", "sera um plus", "plus", "nice to have", "bonus", "seria legal", "e um diferencial"];
const SINAIS_OBRIGATORIO = ["obrigatorio", "obrigatoria", "imprescindivel", "indispensavel", "essencial", "necessario", "necessaria", "exigido", "exigida"];

function secaoDoTitulo(linha: string): SecaoVaga | null {
  // Sem competência na linha: "Desejável conhecimento em Docker" é item, não título.
  if (competenciasNaLinha(normalizar(linha)).length > 0) return null;
  for (const [secao, chaves] of Object.entries(TITULOS_SECAO)) {
    if (pareceTitulo(linha, chaves)) return secao as SecaoVaga;
  }
  return null;
}

function anosNaLinha(linhaNorm: string): number | null {
  if (!contemAlgum(linhaNorm, ["experiencia", "experiencias", "atuacao", "vivencia", "experience"])) return null;
  const m = /(?<![0-9])(\d{1,2})\s*(?:\+|ou mais)?\s*(?:a\s*\d{1,2}\s*)?(?:anos?|years?)(?![a-z])/.exec(linhaNorm);
  if (!m) return null;
  const anos = Number(m[1]);
  return anos > 0 && anos <= 30 ? anos : null;
}

function detectarSenioridade(titulo: string | null, textoNorm: string): VagaAnalisada["senioridade"] {
  const fontes = [titulo ? normalizar(titulo) : "", textoNorm];
  for (const fonte of fontes) {
    if (contemAlgum(fonte, ["senior", "sr", "especialista"])) return "senior";
    if (contemAlgum(fonte, ["pleno", "pl", "mid-level"])) return "pleno";
    if (contemAlgum(fonte, ["junior", "jr", "trainee", "estagio", "estagiario", "estagiaria"])) return "junior";
  }
  return null;
}

function detectarModelo(textoNorm: string): VagaAnalisada["modelo"] {
  if (contemAlgum(textoNorm, ["hibrido", "hibrida", "modelo hibrido"])) return "hibrido";
  if (contemAlgum(textoNorm, ["presencial"])) return "presencial";
  if (contemAlgum(textoNorm, ["remoto", "remota", "home office", "100% remoto", "anywhere"])) return "remoto";
  return null;
}

export function analisarVaga(texto: string): VagaAnalisada {
  const linhas = dividirLinhas(texto).filter(Boolean);
  const temSecaoDeRequisitos = linhas.some((l) => secaoDoTitulo(l) === "obrigatorio");

  const titulo = linhas[0] && linhas[0].split(/\s+/).length <= 12 && !secaoDoTitulo(linhas[0]) ? linhas[0] : null;

  const competencias = new Map<string, RequisitoCompetencia>();
  const idiomas: VagaAnalisada["idiomas"] = [];
  let anosMinimos: VagaAnalisada["anosMinimos"] = null;
  const formacoes: NonNullable<VagaAnalisada["formacao"]>[] = [];

  let secao: SecaoVaga = "geral";
  for (const linha of linhas) {
    const novaSecao = secaoDoTitulo(linha);
    if (novaSecao) {
      secao = novaSecao;
      continue;
    }
    if (secao === "ignorar") continue;

    const norm = normalizar(linha);

    // Prioridade: sinal na própria linha > seção > padrão
    let prioridade: Prioridade;
    if (contemAlgum(norm, SINAIS_DESEJAVEL)) prioridade = "desejavel";
    else if (contemAlgum(norm, SINAIS_OBRIGATORIO)) prioridade = "obrigatorio";
    else if (secao === "obrigatorio") prioridade = "obrigatorio";
    else if (secao === "geral") prioridade = temSecaoDeRequisitos ? "desejavel" : "obrigatorio";
    else prioridade = "desejavel"; // diferenciais e responsabilidades

    for (const { id, termo } of competenciasNaLinha(norm)) {
      const atual = competencias.get(id);
      if (!atual || (atual.prioridade === "desejavel" && prioridade === "obrigatorio")) {
        const c = competenciaPorId(id);
        competencias.set(id, { id, nome: c.nome, categoria: c.categoria, prioridade, termoVaga: termo, trechoVaga: linha });
      }
    }

    for (const idioma of idiomasNaLinha(linha)) idiomas.push({ ...idioma, prioridade });

    if (prioridade === "obrigatorio") {
      const anos = anosNaLinha(norm);
      if (anos !== null && (!anosMinimos || anos > anosMinimos.anos)) anosMinimos = { anos, trecho: linha };
    }

    const formacao = formacaoNaLinha(linha);
    if (formacao) formacoes.push({ ...formacao, prioridade, aceitaCursando: indicaCursando(linha) });
  }

  // Requisito de formação = o menor nível exigido como obrigatório (é o mínimo aceito).
  const obrigatorias = formacoes.filter((f) => f.prioridade === "obrigatorio");
  const formacao =
    (obrigatorias.length ? obrigatorias.sort((a, b) => a.nivel - b.nivel)[0] : formacoes.sort((a, b) => a.nivel - b.nivel)[0]) ?? null;

  // Idioma obrigatório vence o desejável; depois fica o maior nível.
  const idiomasFinais = juntarIdiomas(idiomas).map((i) => ({
    ...i,
    prioridade: idiomas.some((x) => x.idioma === i.idioma && x.prioridade === "obrigatorio") ? ("obrigatorio" as const) : i.prioridade,
  }));

  const textoNorm = normalizar(texto);
  return {
    titulo,
    senioridade: detectarSenioridade(titulo, textoNorm),
    modelo: detectarModelo(textoNorm),
    uf: detectarUF(texto),
    competencias: [...competencias.values()],
    anosMinimos,
    idiomas: idiomasFinais,
    formacao,
  };
}
