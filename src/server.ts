import express, { NextFunction, Request, Response } from "express";
import path from "node:path";
import { initDb } from "./db";
import { HttpError } from "./errors";
import { resumePendingDeliveries } from "./orders";
import { router } from "./routes";
import { startHeartbeat } from "./sse";

const PORT = 3000;
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api", router);

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof SyntaxError) {
    res.status(400).json({ error: "JSON invalide" });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Erreur interne du serveur" });
});

async function start(): Promise<void> {
  await initDb();
  await resumePendingDeliveries();
  startHeartbeat();
  app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
  });
}

start().catch((error: unknown) => {
  console.error("Impossible de démarrer le serveur :", error);
  process.exit(1);
});
