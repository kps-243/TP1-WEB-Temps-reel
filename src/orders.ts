import { getOrders, getProducts, getUsers, saveOrders, saveProducts } from "./db";
import { HttpError } from "./errors";
import { broadcastOrder, broadcastStock } from "./sse";
import { Order, Status } from "./types";

const DELIVERY_DELAY_MS = 20_000;

const TRANSITIONS: Record<Status, Status[]> = {
  preparing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export type CreateOrderInput = Pick<Order, "userId" | "productId" | "quantity">;

function nextOrderId(orders: Order[]): number {
  return orders.reduce((max, order) => Math.max(max, order.id), 0) + 1;
}

function findOrderIn(orders: Order[], id: number): Order {
  const order = orders.find((o) => o.id === id);
  if (!order) throw new HttpError(404, `Commande ${id} introuvable`);
  return order;
}

export async function getOrder(id: number): Promise<Order> {
  return findOrderIn(await getOrders(), id);
}

export async function createOrder({ userId, productId, quantity }: CreateOrderInput): Promise<Order> {
  const users = await getUsers();
  if (!users.some((u) => u.id === userId)) {
    throw new HttpError(404, `Utilisateur ${userId} introuvable`);
  }

  const products = await getProducts();
  const orders = await getOrders();

  const product = products.find((p) => p.id === productId);
  if (!product) throw new HttpError(404, `Produit ${productId} introuvable`);

  if (product.stock < quantity) {
    throw new HttpError(409, `Stock insuffisant pour ${product.name} : ${product.stock} disponible(s)`);
  }

  product.stock -= quantity;

  const order: Order = {
    id: nextOrderId(orders),
    userId,
    productId,
    quantity,
    status: "preparing",
    createdAt: new Date().toISOString(),
  };
  orders.push(order);

  await saveProducts(products);
  await saveOrders(orders);

  broadcastOrder("order-created", order);
  broadcastStock(product);

  return order;
}

export async function updateOrderStatus(id: number, status: Status): Promise<Order> {
  const orders = await getOrders();
  const order = findOrderIn(orders, id);

  if (!TRANSITIONS[order.status].includes(status)) {
    throw new HttpError(
      409,
      status === "cancelled"
        ? `Commande ${id} non annulable : seule une commande en préparation peut l'être (statut actuel : ${order.status})`
        : `Transition interdite pour la commande ${id} : ${order.status} → ${status}`,
    );
  }

  if (status === "cancelled") return cancelOrder(order, orders);

  order.status = status;
  await saveOrders(orders);

  broadcastOrder("order-status-changed", order);

  if (order.status === "shipped") scheduleDelivery(order.id);

  return order;
}

async function cancelOrder(order: Order, orders: Order[]): Promise<Order> {
  const products = await getProducts();
  const product = products.find((p) => p.id === order.productId);

  order.status = "cancelled";
  if (product) product.stock += order.quantity;

  await saveProducts(products);
  await saveOrders(orders);

  broadcastOrder("order-cancelled", order);
  if (product) broadcastStock(product);

  return order;
}

function scheduleDelivery(orderId: number): void {
  setTimeout(() => {
    deliverOrder(orderId).catch((error: unknown) => console.error(error));
  }, DELIVERY_DELAY_MS);
}

async function deliverOrder(orderId: number): Promise<void> {
  const orders = await getOrders();
  const order = orders.find((o) => o.id === orderId);
  if (!order || order.status !== "shipped") return;

  order.status = "delivered";
  await saveOrders(orders);

  broadcastOrder("order-status-changed", order);
  console.log(`Commande ${orderId} livrée automatiquement`);
}

export async function resumePendingDeliveries(): Promise<void> {
  const orders = await getOrders();
  for (const order of orders) {
    if (order.status === "shipped") scheduleDelivery(order.id);
  }
}
