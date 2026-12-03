/**
 * Função serverless da Vercel: POST /api/vaga  { "url": "https://..." }  →  { titulo, empresa, local, texto, ... }
 * Recebe apenas o link da vaga. O currículo nunca é enviado para cá.
 */
import { buscarVaga, ErroBusca } from "../servidor/buscarVaga";

/**
 * Limite simples: 15 buscas por minuto por IP. Fica na memória de cada instância da função,
 * então não é perfeito, mas já barra uso automático abusivo. Para algo mais forte, use o firewall da Vercel.
 */
const JANELA_MS = 60_000;
const MAX_POR_JANELA = 15;
const acessos = new Map<string, number[]>();

function excedeuLimite(ip: string): boolean {
  const agora = Date.now();
  const recentes = (acessos.get(ip) ?? []).filter((t) => agora - t < JANELA_MS);
  recentes.push(agora);
  acessos.set(ip, recentes);
  if (acessos.size > 5000) acessos.clear(); // não deixa a memória crescer sem fim
  return recentes.length > MAX_POR_JANELA;
}

export async function POST(request: Request): Promise<Response> {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "desconhecido";
  if (excedeuLimite(ip)) {
    return Response.json({ erro: "Muitas buscas seguidas. Espere um minuto e tente de novo." }, { status: 429 });
  }
  let link: unknown;
  try {
    link = ((await request.json()) as { url?: unknown }).url;
  } catch {
    return Response.json({ erro: "Envie o link no formato { url }." }, { status: 400 });
  }
  if (typeof link !== "string" || link.length > 2048) {
    return Response.json({ erro: "Link inválido." }, { status: 400 });
  }
  try {
    return Response.json(await buscarVaga(link), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof ErroBusca) return Response.json({ erro: e.message }, { status: e.status });
    return Response.json({ erro: "Algo deu errado ao buscar a vaga. Cole o texto." }, { status: 500 });
  }
}
