import { describe, expect, it } from "vitest";
import cvAjustado from "../src/exemplos/curriculo-ajustado.txt?raw";
import cvProblemas from "../src/exemplos/curriculo-com-problemas.txt?raw";
import vagaFrontend from "../src/exemplos/vaga-frontend.txt?raw";
import { semelhancaCargo, simularATS } from "../src/nucleo/ats";
import { analisarCurriculo, periodosNaLinha, somarMeses } from "../src/nucleo/curriculo";
import { analisar } from "../src/nucleo/index";
import { competenciasNaLinha, normalizar } from "../src/nucleo/texto";
import { analisarVaga } from "../src/nucleo/vaga";

const HOJE = new Date(2026, 11, 1); // 1º de dezembro de 2026: datas "Atual" ficam estáveis

const ids = (texto: string) => competenciasNaLinha(normalizar(texto)).map((o) => o.id);

describe("normalização e busca de termos", () => {
  it("remove acentos e mantém símbolos de tecnologia", () => {
    expect(normalizar("Experiência com C#, Node.js e CI/CD!")).toBe("experiencia com c# node.js e ci/cd");
  });

  it("não confunde termos que contêm outros", () => {
    expect(ids("Javascript")).not.toContain("java");
    expect(ids("NoSQL")).not.toContain("sql");
    expect(ids("Java e SQL")).toEqual(expect.arrayContaining(["java", "sql"]));
  });

  it("não lê o 'js' de Next.js ou Node.js como JavaScript", () => {
    expect(ids("Next.js e Node.js")).not.toContain("javascript");
    expect(ids("Next.js e Node.js")).toEqual(expect.arrayContaining(["nextjs", "nodejs"]));
  });

  it("reconhece sinônimos", () => {
    expect(ids("ReactJS")).toContain("react");
    expect(ids("liderei um time de 4 pessoas")).toContain("lideranca");
  });
});

describe("leitura da vaga", () => {
  const vaga = analisarVaga(vagaFrontend);
  const prioridade = (id: string) => vaga.competencias.find((c) => c.id === id)?.prioridade;

  it("separa obrigatórios e diferenciais", () => {
    expect(prioridade("react")).toBe("obrigatorio");
    expect(prioridade("testes")).toBe("obrigatorio");
    expect(prioridade("docker")).toBe("desejavel");
    expect(prioridade("nextjs")).toBe("desejavel");
  });

  it("extrai experiência mínima, idioma, formação e senioridade", () => {
    expect(vaga.anosMinimos?.anos).toBe(3);
    expect(vaga.idiomas).toEqual([expect.objectContaining({ idioma: "ingles", nivel: 3, prioridade: "obrigatorio" })]);
    expect(vaga.formacao).toEqual(expect.objectContaining({ nivel: 3, aceitaCursando: true }));
    expect(vaga.senioridade).toBe("pleno");
  });

  it("ignora a seção de benefícios", () => {
    expect(vaga.competencias.map((c) => c.trechoVaga).join(" ")).not.toMatch(/Vale-refeição/);
  });

  it("um item 'Desejável ...' não vira título de seção", () => {
    const v = analisarVaga("Requisitos\nReact\nDesejável conhecimento em Docker\nTypeScript");
    expect(v.competencias.find((c) => c.id === "docker")?.prioridade).toBe("desejavel");
    expect(v.competencias.find((c) => c.id === "typescript")?.prioridade).toBe("obrigatorio");
  });
});

describe("datas e tempo de experiência", () => {
  it("lê vários formatos", () => {
    expect(periodosNaLinha("03/2021 – 06/2024", HOJE)).toHaveLength(1);
    expect(periodosNaLinha("Mar 2021 - Atual", HOJE)).toHaveLength(1);
    expect(periodosNaLinha("janeiro de 2019 até dezembro de 2020", HOJE)).toHaveLength(1);
    expect(periodosNaLinha("2018 - 2019", HOJE)).toHaveLength(1);
  });

  it("não conta duas vezes períodos sobrepostos", () => {
    const p = [...periodosNaLinha("01/2020 - 12/2020", HOJE), ...periodosNaLinha("06/2020 - 06/2021", HOJE)];
    expect(somarMeses(p)).toBe(18);
  });

  it("não confunde telefone com período", () => {
    expect(periodosNaLinha("(11) 98765-4321", HOJE)).toHaveLength(0);
  });
});

describe("leitura do currículo", () => {
  const cv = analisarCurriculo(cvAjustado, HOJE);

  it("preenche a ficha de contato", () => {
    expect(cv.nome).toBe("Ana Exemplo da Silva");
    expect(cv.email).toBe("ana.exemplo@email.com");
    expect(cv.telefone).toBe("(11) 90000-0000");
    expect(cv.linkedin).toBe("linkedin.com/in/ana-exemplo");
  });

  it("calcula a experiência só pela seção de experiência", () => {
    // 01/2021 até 12/2026 sem buracos = 72 meses; a formação (2019–2021) não entra na conta
    expect(cv.mesesExperiencia).toBe(72);
  });

  it("reconhece seções, idioma e formação", () => {
    expect(cv.secoes).toEqual(expect.arrayContaining(["experiencia", "formacao", "habilidades", "idiomas"]));
    expect(cv.idiomas).toEqual([expect.objectContaining({ idioma: "ingles", nivel: 3 })]);
    expect(cv.formacao?.nivel).toBe(3);
  });
});

describe("simulação de ATS", () => {
  it("aprova o currículo ajustado", () => {
    const r = analisar(cvAjustado, vagaFrontend, null, HOJE);
    expect(r.ats.veredito).toBe("aprovado");
    expect(r.comparacao.nota).toBeGreaterThanOrEqual(90);
  });

  it("descarta o currículo com problemas e explica o porquê", () => {
    const r = analisar(cvProblemas, vagaFrontend, null, HOJE);
    expect(r.ats.veredito).toBe("descartado");
    const reprovados = r.ats.filtros.filter((f) => !f.passou).map((f) => f.id);
    expect(reprovados).toEqual(expect.arrayContaining(["experiencia", "idioma-ingles"]));
    // Escreveu "ReactJS" e a vaga diz "React": conta como sinônimo, não como termo exato
    expect(r.comparacao.itens.find((i) => i.id === "react")?.status).toBe("sinonimo");
    expect(r.comparacao.sugestoes.some((s) => s.itens?.some((i) => i.startsWith("React (")))).toBe(true);
  });

  it("frase descritiva da vaga não vira 'escrito diferente'", () => {
    // A vaga fala "bancos de dados relacionais"; quem escreveu "SQL" já está certo.
    const r = analisar("Ana\nHabilidades\nSQL e versionamento com GitHub", "Requisitos\nBancos de dados relacionais\nVersionamento de código", null, HOJE);
    expect(r.comparacao.itens.find((i) => i.id === "sql")?.status).toBe("exato");
    expect(r.comparacao.itens.find((i) => i.id === "git")?.status).toBe("exato");
  });

  it("agrupa requisitos faltando numa ação só", () => {
    const r = analisar(cvProblemas, vagaFrontend, null, HOJE);
    expect(r.comparacao.sugestoes.filter((s) => s.titulo.startsWith("Falta")).length).toBe(1);
  });

  it("descarta PDF sem texto (imagem)", () => {
    const vazio = analisar("", vagaFrontend, { paginas: 1, linhasDivididas: 0, caracteresEstranhos: 0 }, HOJE);
    expect(vazio.ats.veredito).toBe("descartado");
    expect(vazio.ats.leitura.find((v) => v.id === "texto")?.status).toBe("erro");
  });

  it("alerta sobre layout em colunas", () => {
    const r = analisar(cvAjustado, vagaFrontend, null, HOJE);
    const comColunas = simularATS(r.curriculo, r.comparacao, r.vaga, { paginas: 1, linhasDivididas: 10, caracteresEstranhos: 0 });
    expect(comColunas.leitura.find((v) => v.id === "colunas")?.status).toBe("alerta");
  });
});

describe("ATS: regras avançadas", () => {
  it("compara o cargo ignorando gênero e senioridade", () => {
    expect(semelhancaCargo("Desenvolvedor(a) Front-end Pleno", ["Desenvolvedora Front-end"]).valor).toBe(1);
    expect(semelhancaCargo("Desenvolvedor(a) Front-end Pleno", ["Analista de Suporte"]).valor).toBe(0);
  });

  it("lê os cargos das experiências", () => {
    expect(analisarCurriculo(cvAjustado, HOJE).cargos).toEqual(["Desenvolvedora Front-end", "Desenvolvedora Web Júnior"]);
  });

  it("modo recrutador: termo exato derruba quem escreveu diferente", () => {
    const r = analisar(cvAjustado.replace(/React(?! Native)/g, "ReactJS"), vagaFrontend, null, HOJE);
    const normal = simularATS(r.curriculo, r.comparacao, r.vaga, null, { corte: 50, exigirTermoExato: false });
    const exato = simularATS(r.curriculo, r.comparacao, r.vaga, null, { corte: 50, exigirTermoExato: true });
    expect(exato.palavrasChave.nota!).toBeLessThan(normal.palavrasChave.nota!);
    expect(exato.ranking.nota).toBeLessThan(normal.ranking.nota);
  });

  it("modo recrutador: corte mais alto elimina", () => {
    const r = analisar(cvProblemas, vagaFrontend, null, HOJE);
    const filtro = (corte: number) =>
      simularATS(r.curriculo, r.comparacao, r.vaga, null, { corte, exigirTermoExato: false }).filtros.find((f) => f.id === "palavras-chave")!;
    expect(filtro(30).passou).toBe(true);
    expect(filtro(90).passou).toBe(false);
  });

  it("avisa sobre lacuna, data sem mês, dados pessoais e localização", () => {
    const cv = [
      "Maria Teste", "maria@email.com | (81) 90000-0000 | Recife - PE", "CPF: 000.000.000-00 · Casada",
      "Experiência Profissional", "Analista de Dados · Empresa A · 2015 – 2017", "Analista de Dados · Empresa B · 01/2020 – Atual",
    ].join("\n");
    const vaga = "Analista de Dados\nModelo híbrido em São Paulo - SP\nRequisitos\nSQL";
    const r = analisar(cv, vaga, null, HOJE);
    const ids = r.ats.avisos.filter((a) => a.status === "alerta").map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(["local", "so-ano", "dados-pessoais"]));
    expect(ids.some((id) => id.startsWith("lacuna"))).toBe(true);
  });

  it("não confunde o sobrenome Filho com dado pessoal", () => {
    expect(analisarCurriculo("João Silva Filho\njoao@email.com", HOJE).dadosSensiveis).toEqual([]);
  });

  it("avisa sobre nome de arquivo genérico", () => {
    const r = analisar(cvAjustado, vagaFrontend, { paginas: 1, linhasDivididas: 0, caracteresEstranhos: 0, nomeArquivo: "curriculo_final.pdf" }, HOJE);
    expect(r.ats.avisos.find((a) => a.id === "arquivo")?.status).toBe("alerta");
  });

  it("alerta palavra-chave repetida demais", () => {
    const encheLinguica = cvAjustado + "\n" + Array(10).fill("React").join(" ");
    const r = analisar(encheLinguica, vagaFrontend, null, HOJE);
    expect(r.ats.avisos.find((a) => a.id === "repeticao")?.status).toBe("alerta");
  });
});
