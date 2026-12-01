import express from "express";
import path from "node:path";
import { initDb } from "./db";
import { resumePendingDeliveries } from "./orders";
import { router } from "./routes";

const PORT = 3000;
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api", router);

async function start(): Promise<void> {
  await initDb();
  await resumePendingDeliveries();
  app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
  });
}

start();
