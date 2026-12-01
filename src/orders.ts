import { getOrders, getProducts, saveOrders, saveProducts } from "./db";
import { broadcast } from "./sse";
import { Order } from "./types";

function nextOrderId(orders: Order[]): number {
  return orders.reduce((max, order) => Math.max(max, order.id), 0) + 1;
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

  broadcast("order-created", order);
  broadcast("stock-changed", product);

  return order;
}
