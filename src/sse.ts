import { Response } from "express";
import { Order, Product } from "./types";

const RETRY_DELAY_MS = 5000;
const HEARTBEAT_INTERVAL_MS = 15_000;

export type OrderEventName = "order-created" | "order-status-changed" | "order-cancelled";
export type StockEventName = "stock-changed";

type Subscriber = {
  res: Response;
  orderId: Order["id"] | null;
};

const subscribers = new Set<Subscriber>();

function sendEvent(res: Response, event: OrderEventName | StockEventName, data: Order | Product): void {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

export function openStream(res: Response, orderId: Order["id"] | null = null): void {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();
  res.write(`retry: ${RETRY_DELAY_MS}\n\n`);

  const subscriber: Subscriber = { res, orderId };
  subscribers.add(subscriber);
  console.log(`Abonné connecté${orderId === null ? "" : ` à la commande ${orderId}`} (${subscribers.size} au total)`);

  res.on("close", () => {
    subscribers.delete(subscriber);
    console.log(`Abonné déconnecté (${subscribers.size} au total)`);
  });
}

export function startHeartbeat(): void {
  setInterval(() => {
    for (const subscriber of subscribers) {
      subscriber.res.write(": heartbeat\n\n");
    }
  }, HEARTBEAT_INTERVAL_MS);
}

export function broadcastOrder(event: OrderEventName, order: Order): void {
  for (const subscriber of subscribers) {
    if (subscriber.orderId === null || subscriber.orderId === order.id) {
      sendEvent(subscriber.res, event, order);
    }
  }
}

export function broadcastStock(product: Product): void {
  for (const subscriber of subscribers) {
    if (subscriber.orderId === null) {
      sendEvent(subscriber.res, "stock-changed", product);
    }
  }
}
