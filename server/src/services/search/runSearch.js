import Restaurant from "../../models/Restaurant.js";
import MenuItem from "../../models/MenuItem.js";
import { estimateForRestaurant } from "../eta.js";
import { fromPoint } from "../../models/common.js";
import { ruleParse } from "./ruleParser.js";
import { llmEnabled, llmParse } from "./llmParser.js";

const RADIUS_KM = 8;
const MAX_RESULTS = 40;
const parseCache = new Map(); // normalized query -> { parsed, source }

const normalize = (q) => String(q).toLowerCase().trim().replace(/\s+/g, " ");
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const stem = (w) => (w.length > 4 ? w.replace(/(es|s)$/, "") : w);

export async function parseQuery(q) {
  const key = normalize(q);
  if (parseCache.has(key)) return parseCache.get(key);
  let entry;
  if (llmEnabled()) {
    try {
      entry = { parsed: await llmParse(key), source: "llm" };
    } catch (err) {
      console.warn("[search] LLM parse failed, using rules:", err.message);
    }
  }
  if (!entry) entry = { parsed: ruleParse(key), source: "rules" };
  // Only cache LLM results and rules (rules are cheap, but caching keeps the Map semantics simple)
  parseCache.set(key, entry);
  if (parseCache.size > 200) parseCache.delete(parseCache.keys().next().value);
  return entry;
}

function itemFilter(f, restaurantIds, { dropTags, dropKeywords }) {
  const filter = { restaurant: { $in: restaurantIds }, isAvailable: true };
  if (f.isVeg != null) filter.isVeg = f.isVeg;
  if (f.maxPrice != null || f.minPrice != null) {
    filter.price = {};
    if (f.maxPrice != null) filter.price.$lte = f.maxPrice;
    if (f.minPrice != null) filter.price.$gte = f.minPrice;
  }
  if (!dropTags && f.tags.length) filter.tags = { $in: f.tags };
  if (!dropKeywords && f.keywords.length) {
    filter.$and = f.keywords.map((k) => {
      const re = new RegExp(escape(stem(k)), "i");
      return { $or: [{ name: re }, { description: re }] };
    });
  }
  return filter;
}

export async function runSearch(f, point) {
  const nearby = await Restaurant.find({
    isOpen: true,
    location: { $near: { $geometry: { type: "Point", coordinates: [point.lng, point.lat] }, $maxDistance: RADIUS_KM * 1000 } },
  });
  const relaxed = [];
  let restaurants = f.cuisines.length ? nearby.filter((r) => f.cuisines.includes(r.cuisine)) : nearby;
  if (f.cuisines.length && !restaurants.length) {
    restaurants = nearby;
    relaxed.push("cuisines");
  }

  const ids = restaurants.map((r) => r._id);
  const attempts = [
    { dropTags: false, dropKeywords: false, note: [] },
    ...(f.tags.length ? [{ dropTags: true, dropKeywords: false, note: ["tags"] }] : []),
    ...(f.keywords.length ? [{ dropTags: true, dropKeywords: true, note: f.tags.length ? ["tags", "keywords"] : ["keywords"] }] : []),
  ];
  let items = [];
  for (const a of attempts) {
    items = await MenuItem.find(itemFilter(f, ids, a)).lean();
    if (items.length) {
      relaxed.push(...a.note);
      break;
    }
  }

  const byId = new Map(restaurants.map((r) => [String(r._id), r]));
  const etas = new Map(await Promise.all(restaurants.map(async (r) => [String(r._id), await estimateForRestaurant(r, point)])));

  let results = items.map((it) => {
    const r = byId.get(String(it.restaurant));
    const tagHits = f.tags.filter((t) => it.tags.includes(t)).length;
    return {
      ...it,
      id: String(it._id),
      restaurant: { id: String(r._id), name: r.name, cuisine: r.cuisine, ratingAvg: r.ratingAvg, position: fromPoint(r.location) },
      eta: etas.get(String(r._id)),
      score: tagHits * 2 + r.ratingAvg,
    };
  });

  if (f.maxEtaMin != null) {
    const fast = results.filter((r) => r.eta.minutes <= f.maxEtaMin);
    if (fast.length || !results.length) results = fast;
    else relaxed.push("eta");
  }

  const sorters = {
    price_asc: (a, b) => a.price - b.price,
    price_desc: (a, b) => b.price - a.price,
    rating: (a, b) => b.restaurant.ratingAvg - a.restaurant.ratingAvg || b.score - a.score,
    eta: (a, b) => a.eta.minutes - b.eta.minutes,
  };
  results.sort(sorters[f.sort] || ((a, b) => b.score - a.score || a.eta.minutes - b.eta.minutes));
  return { relaxed, results: results.slice(0, MAX_RESULTS).map(({ score, ...r }) => r) };
}
