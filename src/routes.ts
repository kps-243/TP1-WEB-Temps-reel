import { Router } from "express";
import { getOrders, getProducts, getUsers } from "./db";
import { createOrder, findOrder, updateOrderStatus } from "./orders";
import { openStream } from "./sse";
import { Status } from "./types";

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

router.get("/orders/:id", async (req, res) => {
  const order = await findOrder(Number(req.params.id));
  if (!order) {
    res.status(404).json({ error: "Commande introuvable" });
    return;
  }
  res.json(order);
});

router.get("/orders/:id/events", async (req, res) => {
  const order = await findOrder(Number(req.params.id));
  if (!order) {
    res.status(404).json({ error: "Commande introuvable" });
    return;
  }
  openStream(res, order.id);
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

type UpdateStatusBody = {
  status: Status;
};

router.patch("/orders/:id/status", async (req, res) => {
  const { status } = req.body as UpdateStatusBody;
  const order = await updateOrderStatus(Number(req.params.id), status);
  res.json(order);
});
