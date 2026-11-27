import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/User.js";
import Restaurant from "../models/Restaurant.js";
import MenuItem from "../models/MenuItem.js";
import Order from "../models/Order.js";
import GroupCart from "../models/GroupCart.js";
import { toPoint } from "../models/common.js";
import { haversineKm } from "../utils/geo.js";
import { RESTAURANTS, CUSTOMERS, DRIVERS, DEMO_PASSWORD } from "./data.js";

const MIN = 60 * 1000;
const rand = (min, max) => min + Math.random() * (max - min);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const travelMin = (a, b) => ((haversineKm(a, b) * 1.3) / 20) * 60;

export async function seed({ quiet = false } = {}) {
  await Promise.all([User, Restaurant, MenuItem, Order, GroupCart].map((M) => M.deleteMany({})));
  await Promise.all([User, Restaurant, MenuItem, Order, GroupCart].map((M) => M.syncIndexes()));

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 8);

  const customers = await User.insertMany(
    CUSTOMERS.map((c) => ({ ...c, role: "customer", passwordHash, location: toPoint(c.lat, c.lng) }))
  );
  const drivers = await User.insertMany(
    DRIVERS.map((d) => ({ ...d, role: "driver", passwordHash, isOnline: false, location: toPoint(d.lat, d.lng) }))
  );

  const restaurants = [];
  for (const r of RESTAURANTS) {
    const owner = await User.create({ name: r.ownerName, email: r.owner, role: "restaurant", passwordHash });
    const restaurant = await Restaurant.create({
      owner: owner._id, name: r.name, cuisine: r.cuisine, address: r.address,
      location: toPoint(r.lat, r.lng), isOpen: true, ratingAvg: r.ratingAvg,
    });
    const items = await MenuItem.insertMany(
      r.items.map(([name, description, price, isVeg, tags]) => ({
        restaurant: restaurant._id, name, description, price, isVeg, tags, isAvailable: true,
      }))
    );
    restaurants.push({ doc: restaurant, items, def: r });
  }

  // ~80 historical delivered orders over the last 14 days
  const orders = [];
  for (let i = 0; i < 80; i++) {
    const { doc, items, def } = restaurants[i % restaurants.length];
    const customer = pick(customers);
    const driver = pick(drivers);
    const custPt = { lat: customer.location.coordinates[1], lng: customer.location.coordinates[0] };
    const restPt = { lat: def.lat, lng: def.lng };

    const chosen = [...items].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 3));
    const lines = chosen.map((it) => ({
      menuItem: it._id, name: it.name, price: it.price, qty: 1 + Math.floor(Math.random() * 2), addedBy: customer._id,
    }));
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);

    const dayOffset = Math.floor(Math.random() * 14);
    const placedAt = new Date(Date.now() - (dayOffset + 0.1) * 24 * 60 * MIN - rand(0, 10 * 60) * MIN);
    const acceptWait = rand(1, 3);
    const prep = Math.max(4, def.prepMedian + rand(-4, 4));
    const pickupWait = rand(2, 6);
    const travel = travelMin(restPt, custPt) * rand(0.9, 1.4);

    const acceptedAt = new Date(placedAt.getTime() + acceptWait * MIN);
    const preparingAt = new Date(acceptedAt.getTime() + 0.5 * MIN);
    const readyAt = new Date(acceptedAt.getTime() + prep * MIN);
    const pickedUpAt = new Date(readyAt.getTime() + pickupWait * MIN);
    const deliveredAt = new Date(pickedUpAt.getTime() + travel * MIN);
    const actual = (deliveredAt - placedAt) / MIN;
    const etaAtPlacement = Math.round(actual + rand(-7, 6));

    orders.push({
      customer: customer._id, restaurant: doc._id, driver: driver._id, items: lines,
      subtotal, deliveryFee: 30, total: subtotal + 30, status: "DELIVERED",
      paymentMethod: Math.random() > 0.5 ? "COD" : "MOCK_ONLINE", isPaid: true,
      deliveryAddress: customer.address, deliveryLocation: customer.location,
      placedAt, acceptedAt, preparingAt, readyAt, pickedUpAt, deliveredAt,
      eta: { minutes: 0, low: 0, high: 0, updatedAt: deliveredAt },
      etaAtPlacement, participants: [customer._id],
      deliveryOtp: String(1000 + Math.floor(Math.random() * 9000)),
      createdAt: placedAt, updatedAt: deliveredAt,
    });
  }
  await Order.insertMany(orders, { timestamps: false });

  if (!quiet) printAccounts();
  return { restaurants: restaurants.length, orders: orders.length };
}

export function printAccounts() {
  const rows = [
    ...CUSTOMERS.map((c) => ["customer", c.email, c.name]),
    ...RESTAURANTS.map((r) => ["restaurant", r.owner, r.name]),
    ...DRIVERS.map((d) => ["driver", d.email, d.name]),
  ];
  console.log(`\n  Demo accounts (password: ${DEMO_PASSWORD})`);
  console.table(rows.map(([role, email, name]) => ({ role, email, name })));
}

export const isConnected = () => mongoose.connection.readyState === 1;
