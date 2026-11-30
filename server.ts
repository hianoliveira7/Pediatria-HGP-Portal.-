import path from "path";
import express from "express";
import { createServer as createViteServer } from "vite";
import app from "./api/index";

const PORT = 3000;

async function bootstrap() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Iniciando servidor em modo DESENVOLVIMENTO com middleware do Vite...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Iniciando servidor em modo PRODUÇÃO...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Servidor rodando com sucesso na porta ${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error("Falha ao iniciar o servidor express:", err);
  process.exit(1);
});
