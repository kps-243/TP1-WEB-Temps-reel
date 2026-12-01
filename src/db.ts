import { Config, JsonDB } from "node-json-db";
import { Order, Product, User } from "./types";

const db = new JsonDB(new Config("data/db", true, true, "/"));

const seedUsers: User[] = [
  { id: 1, name: "Alice Martin", username: "alice", email: "alice@example.com" },
  { id: 2, name: "Bob Durand", username: "bob", email: "bob@example.com" },
];

const seedProducts: Product[] = [
  { id: 1, name: "Clavier mécanique", stock: 10 },
  { id: 2, name: "Souris sans fil", stock: 5 },
  { id: 3, name: "Écran 27 pouces", stock: 3 },
];

export async function initDb(): Promise<void> {
  if (!(await db.exists("/users"))) await db.push("/users", seedUsers);
  if (!(await db.exists("/products"))) await db.push("/products", seedProducts);
  if (!(await db.exists("/orders"))) await db.push("/orders", []);
}

export function getUsers(): Promise<User[]> {
  return db.getObject<User[]>("/users");
}

export function getProducts(): Promise<Product[]> {
  return db.getObject<Product[]>("/products");
}

export function getOrders(): Promise<Order[]> {
  return db.getObject<Order[]>("/orders");
}

export function saveProducts(products: Product[]): Promise<void> {
  return db.push("/products", products);
}

export function saveOrders(orders: Order[]): Promise<void> {
  return db.push("/orders", orders);
}
