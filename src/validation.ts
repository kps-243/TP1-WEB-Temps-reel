import { HttpError } from "./errors";
import { CreateOrderInput } from "./orders";
import { Status } from "./types";

const STATUSES: Status[] = ["preparing", "shipped", "delivered", "cancelled"];

function isStatus(value: unknown): value is Status {
  return STATUSES.some((status) => status === value);
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

export function parseId(value: string): number {
  const id = Number(value);
  if (!isPositiveInteger(id)) throw new HttpError(400, `Identifiant invalide : ${value}`);
  return id;
}

export function parseCreateOrderBody(body: unknown): CreateOrderInput {
  if (typeof body !== "object" || body === null) {
    throw new HttpError(400, "Corps JSON attendu : { userId, productId, quantity }");
  }

  const { userId, productId, quantity } = body as Record<string, unknown>;

  if (!isPositiveInteger(userId)) throw new HttpError(400, "userId doit être un entier positif");
  if (!isPositiveInteger(productId)) throw new HttpError(400, "productId doit être un entier positif");
  if (!isPositiveInteger(quantity)) throw new HttpError(400, "quantity doit être un entier positif");

  return { userId, productId, quantity };
}

export function parseStatusBody(body: unknown): Status {
  if (typeof body !== "object" || body === null) {
    throw new HttpError(400, "Corps JSON attendu : { status }");
  }

  const { status } = body as Record<string, unknown>;

  if (!isStatus(status)) {
    throw new HttpError(400, `status doit valoir : ${STATUSES.join(", ")}`);
  }

  return status;
}
