import { Router } from "express";
import { getOrders, getProducts, getUsers } from "./db";
import { createOrder, getOrder, updateOrderStatus } from "./orders";
import { openStream } from "./sse";
import { Status } from "./types";
import { parseCreateOrderBody, parseId } from "./validation";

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
  res.json(await getOrder(parseId(req.params.id)));
});

router.get("/orders/:id/events", async (req, res) => {
  const order = await getOrder(parseId(req.params.id));
  openStream(res, order.id);
});

router.post("/orders", async (req, res) => {
  const order = await createOrder(parseCreateOrderBody(req.body));
  res.status(201).json(order);
});

type UpdateStatusBody = {
  status: Status;
};

router.patch("/orders/:id/status", async (req, res) => {
  const { status } = req.body as UpdateStatusBody;
  const order = await updateOrderStatus(parseId(req.params.id), status);
  res.json(order);
});
