import { z } from "zod";
import MenuItem from "../models/MenuItem.js";
import Restaurant from "../models/Restaurant.js";
import { HttpError } from "../middleware/errorHandler.js";
import { TAGS } from "../services/search/vocab.js";

const base = {
  name: z.string().trim().min(2).max(80),
  description: z.string().max(300).default(""),
  price: z.coerce.number().int().min(1).max(5000),
  image: z.string().max(500).default(""),
  isVeg: z.boolean().default(true),
  tags: z.array(z.enum(TAGS)).max(6).default([]),
  isAvailable: z.boolean().default(true),
};

export const createSchema = z.object(base);
export const updateSchema = z.object(base).partial();

async function myRestaurant(userId) {
  const r = await Restaurant.findOne({ owner: userId }).select("_id");
  if (!r) throw new HttpError(404, "No restaurant on this account");
  return r;
}

export async function create(req, res) {
  const r = await myRestaurant(req.user.id);
  const item = await MenuItem.create({ ...req.body, restaurant: r._id });
  res.status(201).json({ item });
}

export async function update(req, res) {
  const r = await myRestaurant(req.user.id);
  const item = await MenuItem.findOneAndUpdate({ _id: req.params.id, restaurant: r._id }, req.body, { new: true });
  if (!item) throw new HttpError(404, "Menu item not found");
  res.json({ item });
}

export async function remove(req, res) {
  const r = await myRestaurant(req.user.id);
  const item = await MenuItem.findOneAndDelete({ _id: req.params.id, restaurant: r._id });
  if (!item) throw new HttpError(404, "Menu item not found");
  res.json({ ok: true });
}
