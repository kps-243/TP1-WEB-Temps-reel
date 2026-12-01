import { Router } from "express";
import { getProducts, getUsers } from "./db";
import { openStream } from "./sse";

export const router = Router();

router.get("/events", (_req, res) => {
  openStream(res);
});

router.get("/users", async (_req, res) => {
  res.json(await getUsers());
});

router.get("/products", async (_req, res) => {
  res.json(await getProducts());
});
