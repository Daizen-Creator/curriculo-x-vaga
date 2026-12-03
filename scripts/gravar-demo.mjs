// Grava o GIF da demo (docs/demo.gif) usando o Edge ou o Chrome já instalado no computador.
// Uso: com o site rodando (npm run dev), execute:
//   node scripts/gravar-demo.mjs [url] [msedge|chrome]
// Só usa os exemplos fictícios do próprio site. Nenhum dado real aparece no GIF.
import { mkdirSync, writeFileSync } from "node:fs";
import gifenc from "gifenc"; // pacote CommonJS: importa o objeto inteiro
import { chromium } from "playwright-core";
import pngjs from "pngjs";

const { applyPalette, GIFEncoder, quantize } = gifenc;
const { PNG } = pngjs;

const URL = process.argv[2] ?? "http://localhost:5173/";
const CANAL = process.argv[3] ?? "msedge";
const SAIDA = "docs/demo.gif";
const FPS = 9;

const navegador = await chromium.launch({ channel: CANAL });
const pagina = await navegador.newPage({
  viewport: { width: 900, height: 820 },
  deviceScaleFactor: 0.8, // GIF com 720px de largura: nítido no README e leve
  colorScheme: "light",
  reducedMotion: "no-preference",
});
await pagina.goto(URL, { waitUntil: "networkidle" });

/** @type {{ png: Buffer, ms: number }[]} */
const quadros = [];
let ultimo = Date.now();

/** Captura quadros por `ms` milissegundos, registrando o tempo real entre eles. */
async function gravar(ms) {
  const fim = Date.now() + ms;
  while (Date.now() < fim) {
    const png = await pagina.screenshot();
    const agora = Date.now();
    if (quadros.length) quadros[quadros.length - 1].ms = agora - ultimo;
    quadros.push({ png, ms: 1000 / FPS });
    ultimo = agora;
    const espera = 1000 / FPS - (Date.now() - agora);
    if (espera > 0) await pagina.waitForTimeout(espera);
  }
}

async function rolarAte(seletor, margem = 24) {
  await pagina.evaluate(
    ([s, m]) => {
      const el = document.querySelector(s);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - m, behavior: "smooth" });
    },
    [seletor, margem],
  );
}

// 1. Tela inicial
await gravar(1600);

// 2. Exemplo que é cortado: veredito, anel e funil animando
await pagina.getByRole("button", { name: "Currículo que é cortado" }).click();
await gravar(3200);

// 3. O que fazer agora
await rolarAte("#titulo-acoes");
await gravar(2600);

// 4. Palavras da vaga e "Brinque de recrutador": o corte sobe e a pessoa passa a ser cortada
await rolarAte("#titulo-palavras");
await gravar(1600);
const controle = pagina.locator('input[type="range"]');
await controle.focus();
for (let i = 0; i < 6; i++) {
  await pagina.keyboard.press("ArrowRight");
  await gravar(380);
}
await gravar(1800);

await navegador.close();

// ---------- Montagem do GIF ----------
const imagens = quadros.map((q) => PNG.sync.read(q.png));
const { width, height } = imagens[0];

// Uma paleta só para todos os quadros (sem piscar), feita com uma amostra de pixels de vários quadros.
const amostras = [];
for (let q = 0; q < imagens.length; q += 4) {
  const d = imagens[q].data;
  for (let p = 0; p < d.length; p += 4 * 7) amostras.push(d[p], d[p + 1], d[p + 2], d[p + 3]);
}
const paleta = quantize(new Uint8Array(amostras), 255);
paleta.push([255, 0, 255]); // cor reservada para "pixel igual ao quadro anterior"
const transparente = paleta.length - 1;

const gif = GIFEncoder();
let anterior = null;
let quadroPendente = null;

for (let q = 0; q < imagens.length; q++) {
  const rgba = imagens[q].data;
  // Quadro idêntico ao anterior: só estende o tempo dele.
  if (anterior && Buffer.compare(rgba, anterior) === 0) {
    quadroPendente.ms += quadros[q].ms;
    continue;
  }
  if (quadroPendente) gif.writeFrame(quadroPendente.indices, width, height, quadroPendente.opcoes(quadroPendente.ms));
  const indices = applyPalette(rgba, paleta);
  if (anterior) {
    // Só os pixels que mudaram entram no quadro; o resto fica transparente e mostra o quadro anterior.
    for (let p = 0, i = 0; p < rgba.length; p += 4, i++) {
      if (rgba[p] === anterior[p] && rgba[p + 1] === anterior[p + 1] && rgba[p + 2] === anterior[p + 2]) indices[i] = transparente;
    }
  }
  const primeiro = !anterior;
  quadroPendente = {
    indices,
    ms: quadros[q].ms,
    opcoes: (ms) => ({ palette: paleta, delay: Math.round(ms), transparent: !primeiro, transparentIndex: transparente, dispose: 1 }),
  };
  anterior = rgba;
}
quadroPendente.ms += 1500; // segura o último quadro antes de recomeçar
gif.writeFrame(quadroPendente.indices, width, height, quadroPendente.opcoes(quadroPendente.ms));
gif.finish();

// Opcional: salva alguns quadros soltos para conferir (DEMO_QUADROS=pasta)
if (process.env.DEMO_QUADROS) {
  mkdirSync(process.env.DEMO_QUADROS, { recursive: true });
  for (const fracao of [0.3, 0.55, 0.75, 1]) {
    const i = Math.min(quadros.length - 1, Math.floor(quadros.length * fracao));
    writeFileSync(`${process.env.DEMO_QUADROS}/quadro-${i}.png`, quadros[i].png);
  }
}

mkdirSync("docs", { recursive: true });
writeFileSync(SAIDA, gif.bytes());
console.log(`${SAIDA}: ${width}x${height}, ${quadros.length} capturas, ${(gif.bytes().length / 1024 / 1024).toFixed(2)} MB`);
