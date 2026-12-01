import { Router } from "express";
import { getOrders, getProducts, getUsers } from "./db";
import { createOrder } from "./orders";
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

router.get("/orders", async (_req, res) => {
  res.json(await getOrders());
});

type CreateOrderBody = {
  userId: number;
  productId: number;
  quantity: number;
};

router.post("/orders", async (req, res) => {
  const { userId, productId, quantity } = req.body as CreateOrderBody;
  const order = await createOrder(userId, productId, quantity);
  res.status(201).json(order);
});
