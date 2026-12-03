// Gera testes/fixtures/curriculo-duas-colunas.pdf: um currículo fictício em duas colunas,
// o layout de "template bonito" que costuma confundir ATS. Sem dependências.
// Uso: node scripts/gerar-pdf-teste.mjs
import { mkdirSync, writeFileSync } from "node:fs";

const esquerda = [
  "Ana Exemplo da Silva", "", "CONTATO", "ana.exemplo@email.com", "(11) 90000-0000", "",
  "HABILIDADES", "React", "TypeScript", "HTML e CSS", "Git", "", "IDIOMAS", "Ingles avancado",
];
const direita = [
  "", "", "EXPERIENCIA PROFISSIONAL", "Desenvolvedora Front-end", "Loja Ficticia S.A.", "03/2023 - Atual",
  "Desenvolvi telas com React e TypeScript", "e integrei o front-end com APIs REST.", "",
  "FORMACAO ACADEMICA", "Tecnologo em Analise e", "Desenvolvimento de Sistemas",
];

const escapar = (t) => t.replace(/[\\()]/g, "\\$&");
const linhas = [];
const total = Math.max(esquerda.length, direita.length);
for (let i = 0; i < total; i++) {
  const y = 790 - i * 18;
  if (esquerda[i]) linhas.push(`BT /F1 10 Tf 40 ${y} Td (${escapar(esquerda[i])}) Tj ET`);
  if (direita[i]) linhas.push(`BT /F1 10 Tf 230 ${y} Td (${escapar(direita[i])}) Tj ET`);
}
const conteudo = linhas.join("\n");

const objetos = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  `<< /Length ${Buffer.byteLength(conteudo, "latin1")} >>\nstream\n${conteudo}\nendstream`,
];

let pdf = "%PDF-1.4\n";
const offsets = [];
objetos.forEach((obj, i) => {
  offsets.push(Buffer.byteLength(pdf, "latin1"));
  pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
});
const inicioXref = Buffer.byteLength(pdf, "latin1");
pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`;

mkdirSync("testes/fixtures", { recursive: true });
writeFileSync("testes/fixtures/curriculo-duas-colunas.pdf", Buffer.from(pdf, "latin1"));
console.log("PDF gerado em testes/fixtures/curriculo-duas-colunas.pdf");
