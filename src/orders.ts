import { getOrders, getProducts, saveOrders, saveProducts } from "./db";
import { broadcastOrder, broadcastStock } from "./sse";
import { Order, Status } from "./types";

const DELIVERY_DELAY_MS = 20_000;

function nextOrderId(orders: Order[]): number {
  return orders.reduce((max, order) => Math.max(max, order.id), 0) + 1;
}

export async function findOrder(id: number): Promise<Order | undefined> {
  const orders = await getOrders();
  return orders.find((o) => o.id === id);
}

export async function createOrder(
  userId: number,
  productId: number,
  quantity: number,
): Promise<Order> {
  const products = await getProducts();
  const orders = await getOrders();

  const product = products.find((p) => p.id === productId);
  if (!product) throw new Error("Produit introuvable");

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

  const order = orders.find((o) => o.id === id);
  if (!order) throw new Error("Commande introuvable");

  if (status === "cancelled") return cancelOrder(order, orders);

  order.status = status;
  await saveOrders(orders);

  broadcastOrder("order-status-changed", order);

  if (order.status === "shipped") scheduleDelivery(order.id);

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
