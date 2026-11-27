import { CUISINES, TAGS } from "./vocab.js";
import { filtersSchema } from "./schema.js";

// phrase -> tag (checked longest first)
const TAG_SYNONYMS = {
  "high protein": "high protein", protein: "high protein", "quick bite": "quick bite", snack: "quick bite", snacks: "quick bite",
  spicy: "spicy", hot: "spicy", fiery: "spicy", mild: "mild", "not spicy": "mild",
  sweet: "sweet", sweets: "sweet", cheesy: "cheesy", cheese: "cheesy", fried: "fried", crispy: "fried",
  healthy: "healthy", light: "light", comfort: "comfort", sharing: "sharing", share: "sharing", party: "sharing",
  breakfast: "breakfast",
};

// phrase -> cuisine. `keep` = also keep the word as a dish keyword.
const CUISINE_SYNONYMS = {
  "north indian": { c: "north indian" }, "south indian": { c: "south indian" }, "street food": { c: "street food" },
  "fast food": { c: "fast food" }, chinese: { c: "chinese" }, italian: { c: "italian" }, desserts: { c: "desserts" },
  dessert: { c: "desserts" }, cafe: { c: "cafe" }, punjabi: { c: "north indian" },
  biryani: { c: "biryani", keep: true }, pizza: { c: "italian", keep: true }, pizzas: { c: "italian", keep: true },
  pasta: { c: "italian", keep: true }, noodles: { c: "chinese", keep: true }, momos: { c: "chinese", keep: true },
  dosa: { c: "south indian", keep: true }, idli: { c: "south indian", keep: true },
};

const NON_VEG_WORDS = ["chicken", "mutton", "fish", "egg", "eggs", "prawn", "prawns", "meat", "pepperoni"];

const STOPWORDS = new Set(
  ("a an the and or with without for to of in on at from by me my i we us you something anything some any food foods dish dishes " +
    "want wanna need get give show find craving crave like love please near nearby around item items meal meals good nice " +
    "really very that this is are be can could would should some order orders deliver delivered delivery min mins minute minutes " +
    "rs rupees inr under below less than within above over more cheap budget best top rated fast quick quickly fastest " +
    "veg vegetarian non nonveg tasty yummy delicious today tonight now lunch dinner eat eating hungry place restaurant restaurants " +
    "price priced cost costs costing affordable expensive hi hey").split(/\s+/)
);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function ruleParse(query) {
  let q = ` ${String(query).toLowerCase().replace(/₹/g, " ").replace(/[^a-z0-9<>\s-]/g, " ").replace(/\s+/g, " ")} `;
  const out = { isVeg: null, maxPrice: null, minPrice: null, cuisines: [], tags: [], keywords: [], maxEtaMin: null, sort: null };
  const take = (re, fn) => {
    q = q.replace(re, (...m) => {
      fn(m);
      return " ";
    });
  };

  // Time: "in 20 min", "within 30 minutes", "under 25 mins"
  take(/\b(?:in|within|under|below|less than|<)\s*(\d{1,3})\s*(?:min|mins|minute|minutes)\b/g, (m) => (out.maxEtaMin = Number(m[1])));
  // Price
  take(/(?:\b(?:under|below|less than|within|upto|up to|max)|<)\s*(?:rs\s*)?(\d{2,5})\b/g, (m) => (out.maxPrice = Number(m[1])));
  take(/(?:\b(?:above|over|more than|min)|>)\s*(?:rs\s*)?(\d{2,5})\b/g, (m) => (out.minPrice = Number(m[1])));

  // Veg / non-veg
  if (/\bnon[\s-]?veg(etarian)?\b|\bnonveg\b/.test(q)) {
    out.isVeg = false;
    take(/\bnon[\s-]?veg(etarian)?\b|\bnonveg\b/g, () => {});
  } else if (NON_VEG_WORDS.some((w) => new RegExp(`\\b${w}\\b`).test(q))) {
    out.isVeg = false;
  } else if (/\b(veg|vegetarian|veggie|pure veg)\b/.test(q)) {
    out.isVeg = true;
  }

  // Multi-word phrases first, longest first
  for (const [phrase, tag] of Object.entries(TAG_SYNONYMS).sort((a, b) => b[0].length - a[0].length)) {
    take(new RegExp(`\\b${escape(phrase)}\\b`, "g"), () => out.tags.push(tag));
  }
  for (const [phrase, { c, keep }] of Object.entries(CUISINE_SYNONYMS).sort((a, b) => b[0].length - a[0].length)) {
    const re = new RegExp(`\\b${escape(phrase)}\\b`, "g");
    if (re.test(q)) {
      out.cuisines.push(c);
      if (keep) out.keywords.push(phrase);
      q = q.replace(re, " ");
    }
  }

  // Speed and sort words
  if (/\b(fastest)\b/.test(q)) out.sort = "eta";
  if (/\b(fast|quick|quickly|asap|hurry)\b/.test(q) && out.maxEtaMin == null) out.maxEtaMin = 30;
  if (/\b(cheap|cheapest|budget|affordable|economical)\b/.test(q)) out.sort = "price_asc";
  if (/\b(best|top rated|top-rated|highest rated|popular)\b/.test(q)) out.sort = "rating";
  if (/\b(expensive|premium|fancy)\b/.test(q)) out.sort = "price_desc";

  // Leftover meaningful words become dish keywords
  for (const w of q.split(/\s+/)) {
    if (!w || w.length < 3 || /^\d+$/.test(w) || STOPWORDS.has(w)) continue;
    if (CUISINES.includes(w) || TAGS.includes(w)) continue;
    out.keywords.push(w);
  }
  return filtersSchema.parse(out);
}
