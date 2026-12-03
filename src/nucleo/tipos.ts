export type Competencia = {
  id: string;
  nome: string;
  categoria: string;
  sinonimos: string[];
};

export type Prioridade = "obrigatorio" | "desejavel";

/** 1 básico · 2 intermediário · 3 avançado · 4 fluente · 5 nativo */
export type Idioma = { idioma: string; nivel: number | null; trecho: string };

/** 1 médio · 2 técnico · 3 superior · 4 pós/MBA · 5 mestrado · 6 doutorado */
export type Formacao = { nivel: number; cursando: boolean; trecho: string };

export type RequisitoCompetencia = {
  id: string;
  nome: string;
  categoria: string;
  prioridade: Prioridade;
  termoVaga: string;
  trechoVaga: string;
};

export type VagaAnalisada = {
  titulo: string | null;
  senioridade: "junior" | "pleno" | "senior" | null;
  modelo: "remoto" | "hibrido" | "presencial" | null;
  uf: string | null;
  competencias: RequisitoCompetencia[];
  anosMinimos: { anos: number; trecho: string } | null;
  idiomas: (Idioma & { prioridade: Prioridade })[];
  formacao: (Formacao & { prioridade: Prioridade; aceitaCursando: boolean }) | null;
};

export type SecaoCurriculo =
  | "resumo"
  | "experiencia"
  | "formacao"
  | "habilidades"
  | "idiomas"
  | "cursos"
  | "projetos"
  | "contato";

export type CompetenciaNoCurriculo = {
  id: string;
  termos: string[];
  trechos: string[];
  secoes: SecaoCurriculo[];
};

export type Periodo = { inicioMes: number; fimMes: number; trecho: string; soAno: boolean };

export type CurriculoAnalisado = {
  /** Cargos lidos nas experiências, do mais recente ao mais antigo (na ordem do currículo). */
  cargos: string[];
  uf: string | null;
  dadosSensiveis: string[];
  repeticoes: { id: string; vezes: number }[];
  lacunas: { meses: number; depoisDe: number }[];
  nome: string | null;
  email: string | null;
  telefone: string | null;
  linkedin: string | null;
  secoes: SecaoCurriculo[];
  competencias: CompetenciaNoCurriculo[];
  periodos: Periodo[];
  mesesExperiencia: number;
  idiomas: Idioma[];
  formacao: Formacao | null;
  palavras: number;
};
