import bcrypt from "bcryptjs";
import { z } from "zod";
import User from "../models/User.js";
import Restaurant from "../models/Restaurant.js";
import { toPoint } from "../models/common.js";
import { signToken } from "../middleware/auth.js";
import { HttpError } from "../middleware/errorHandler.js";
import { CUISINES } from "../services/search/vocab.js";
import { DEMO_CENTER } from "../utils/geo.js";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(6).max(100),
  role: z.enum(["customer", "restaurant", "driver"]),
  address: z.string().max(200).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  restaurant: z
    .object({
      name: z.string().trim().min(2).max(80),
      cuisine: z.enum(CUISINES),
      address: z.string().max(200).default(""),
      lat: z.coerce.number().min(-90).max(90).optional(),
      lng: z.coerce.number().min(-180).max(180).optional(),
    })
    .optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export async function register(req, res) {
  const { name, email, password, role, address, lat, lng, restaurant } = req.body;
  if (await User.exists({ email })) throw new HttpError(409, "That email is already registered");
  if (role === "restaurant" && !restaurant) throw new HttpError(400, "Restaurant details are required");

  const point = toPoint(lat ?? DEMO_CENTER.lat, lng ?? DEMO_CENTER.lng);
  const user = await User.create({
    name, email, role,
    passwordHash: await bcrypt.hash(password, 10),
    address: address || "",
    location: role === "restaurant" ? undefined : point,
  });

  if (role === "restaurant") {
    await Restaurant.create({
      owner: user._id,
      name: restaurant.name,
      cuisine: restaurant.cuisine,
      address: restaurant.address,
      location: toPoint(restaurant.lat ?? DEMO_CENTER.lat, restaurant.lng ?? DEMO_CENTER.lng),
      ratingAvg: 4.0,
    });
  }
  res.status(201).json({ token: signToken(user), user: user.toPublic() });
}

export async function login(req, res) {
  const user = await User.findOne({ email: req.body.email });
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    throw new HttpError(401, "Wrong email or password");
  }
  res.json({ token: signToken(user), user: user.toPublic() });
}

export async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) throw new HttpError(401, "Account not found");
  res.json({ user: user.toPublic() });
}
