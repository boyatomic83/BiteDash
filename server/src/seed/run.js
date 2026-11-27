import "../config/env.js";
import mongoose from "mongoose";
import { seed } from "./seed.js";

const uri = (process.env.MONGO_URI || "").trim();
if (!uri) {
  console.log("MONGO_URI is empty: the in-memory database is seeded automatically when the server boots.");
  process.exit(0);
}

await mongoose.connect(uri);
const result = await seed();
console.log(`Seeded ${result.restaurants} restaurants and ${result.orders} historical orders.`);
await mongoose.disconnect();
