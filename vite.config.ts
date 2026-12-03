import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { POST } from "./api/vaga";

/** Em desenvolvimento, atende /api/vaga com a mesma função que roda na Vercel. */
function apiLocal(): Plugin {
  return {
    name: "api-local",
    configureServer(server) {
      server.middlewares.use("/api/vaga", async (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.end();
          return;
        }
        const partes: Buffer[] = [];
        for await (const parte of req) partes.push(parte as Buffer);
        const resposta = await POST(
          new Request("http://localhost/api/vaga", { method: "POST", body: Buffer.concat(partes).toString("utf8") }),
        );
        res.statusCode = resposta.status;
        res.setHeader("content-type", "application/json; charset=utf-8");
        res.end(await resposta.text());
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), apiLocal()],
  // No GitHub Pages o site fica em /curriculo-x-vaga/; na Vercel e no dev, na raiz.
  base: process.env.BASE_PATH ?? "/",
});
