import { Response } from "express";

export type EventName =
  | "order-created"
  | "order-status-changed"
  | "order-cancelled"
  | "stock-changed";

const subscribers = new Set<Response>();

export function sendEvent(res: Response, event: EventName, data: unknown): void {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

export function openStream(res: Response): void {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  subscribers.add(res);
  console.log(`Abonné connecté (${subscribers.size} au total)`);

  res.on("close", () => {
    subscribers.delete(res);
    console.log(`Abonné déconnecté (${subscribers.size} au total)`);
  });
}

export function broadcast(event: EventName, data: unknown): void {
  for (const res of subscribers) {
    sendEvent(res, event, data);
  }
}
