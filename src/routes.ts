import { Router } from "express";
import { getProducts, getUsers } from "./db";

export const router = Router();

router.get("/users", async (_req, res) => {
  res.json(await getUsers());
});

router.get("/products", async (_req, res) => {
  res.json(await getProducts());
});
