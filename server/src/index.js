import "./config/env.js";
import http from "node:http";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import { connectDB } from "./config/db.js";
import { initSocket } from "./socket/index.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";
import { seed } from "./seed/seed.js";
import User from "./models/User.js";
import authRoutes from "./routes/auth.js";
import restaurantRoutes from "./routes/restaurants.js";
import menuRoutes from "./routes/menu.js";
import orderRoutes from "./routes/orders.js";
import driverRoutes from "./routes/driver.js";
import groupRoutes from "./routes/group.js";
import searchRoutes from "./routes/search.js";

const app = express();
app.set("trust proxy", 1);
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

app.get("/api/health", (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

app.use("/api/auth", authRoutes);
app.use("/api/restaurants", restaurantRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/driver", driverRoutes);
app.use("/api/group", groupRoutes);
app.use("/api/search", searchRoutes);

app.use("/api", notFound);
app.use(errorHandler);

const server = http.createServer(app);
initSocket(server);

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  const inMemory = await connectDB();
  if (inMemory || !(await User.exists({}))) {
    console.log("[seed] seeding demo data...");
    await seed();
  }
  server.listen(PORT, () => console.log(`[server] listening on http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error("[server] failed to start", err);
  process.exit(1);
});
