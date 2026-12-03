import { describe, expect, it } from "vitest";
import { ErroBusca, extrairVaga, htmlParaTexto, ipPrivado, validarUrl } from "../servidor/buscarVaga";

const paginaComJsonLd = `<!doctype html><html><head><title>Vaga</title>
<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@type": "JobPosting",
  title: "Desenvolvedor(a) Front-end Pleno",
  hiringOrganization: { "@type": "Organization", name: "Empresa Exemplo" },
  jobLocation: { "@type": "Place", address: { addressLocality: "São Paulo", addressRegion: "SP" } },
  employmentType: "FULL_TIME",
  description:
    "&lt;p&gt;Buscamos uma pessoa para o time de pagamentos.&lt;/p&gt;&lt;h3&gt;Requisitos&lt;/h3&gt;&lt;ul&gt;&lt;li&gt;React e TypeScript&lt;/li&gt;&lt;li&gt;Ingl&amp;ecirc;s avan&amp;ccedil;ado&lt;/li&gt;&lt;/ul&gt;",
})}</script></head><body><nav>menu</nav></body></html>`;

describe("extração da vaga", () => {
  it("usa os dados estruturados (JSON-LD) quando existem", () => {
    const v = extrairVaga(paginaComJsonLd, "https://empresa.gupy.io/jobs/1");
    expect(v.fonte).toBe("estruturado");
    expect(v.titulo).toBe("Desenvolvedor(a) Front-end Pleno");
    expect(v.empresa).toBe("Empresa Exemplo");
    expect(v.local).toBe("São Paulo - SP");
    expect(v.texto).toContain("Requisitos\n- React e TypeScript\n- Inglês avançado");
  });

  it("cai para o texto da página quando não há dados estruturados", () => {
    const corpo = "<p>Responsabilidades e requisitos da vaga de analista de dados com SQL e Power BI.</p>".repeat(5);
    const html = `<html><head><meta property="og:title" content="Analista de Dados"></head><body><header>topo</header><main>${corpo}</main><footer>rodapé</footer></body></html>`;
    const v = extrairVaga(html, "https://vagas.exemplo.com/1");
    expect(v.fonte).toBe("pagina");
    expect(v.titulo).toBe("Analista de Dados");
    expect(v.texto).not.toContain("rodapé");
  });

  it("ignora links de vagas relacionadas e menus", () => {
    const corpo = "<p>Requisitos: experiência com Java e Spring Boot para sistemas de pagamento em produção.</p>".repeat(4);
    const relacionadas = '<ul><li><a href="/php">Vagas de Desenvolvedor PHP</a></li><li><a href="/rh">Moura\'s R&amp;S</a></li></ul>';
    const v = extrairVaga(`<html><body><main>${corpo}${relacionadas}</main></body></html>`, "https://vagas.exemplo.com/1");
    expect(v.texto).not.toMatch(/PHP|R&S/);
  });

  it("explica o bloqueio do LinkedIn", () => {
    expect(() => extrairVaga("<html><body>Entre para ver</body></html>", "https://www.linkedin.com/jobs/view/1")).toThrow(/LinkedIn/);
  });

  it("converte listas e entidades", () => {
    expect(htmlParaTexto("<ul><li>Git&nbsp;e&nbsp;CI</li><li>A &amp; B</li></ul>")).toBe("- Git e CI\n- A & B");
  });
});

describe("segurança do link", () => {
  it("bloqueia endereços internos", async () => {
    for (const link of [
      "http://localhost:3000",
      "http://127.0.0.1/admin",
      "http://192.168.0.1",
      "http://10.0.0.5",
      "http://169.254.169.254/latest/meta-data",
      "http://[::1]/",
      "http://intranet/",
      "ftp://exemplo.com/vaga",
      "https://usuario:senha@exemplo.com",
      "https://exemplo.com:8080/vaga",
    ]) {
      await expect(validarUrl(link), link).rejects.toBeInstanceOf(ErroBusca);
    }
  });

  it("reconhece IPs privados, inclusive em IPv6 mapeado", () => {
    expect(ipPrivado("172.20.1.1")).toBe(true);
    expect(ipPrivado("::ffff:127.0.0.1")).toBe(true);
    expect(ipPrivado("fd00::1")).toBe(true);
    expect(ipPrivado("8.8.8.8")).toBe(false);
  });
});
