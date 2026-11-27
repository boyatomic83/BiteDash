// Emoji + gradient tiles so every dish and restaurant has a pleasant visual without image assets.
const DISH_EMOJI = [
  [/pizza/i, "🍕"], [/pasta|penne|fettuccine|alfredo/i, "🍝"], [/garlic bread|naan|bhature/i, "🫓"],
  [/biryani|rice|bath/i, "🍛"], [/dosa/i, "🥞"], [/idli|vada/i, "🍘"], [/coffee/i, "☕"], [/lassi|falooda/i, "🥤"],
  [/noodle/i, "🍜"], [/momo|dumpling/i, "🥟"], [/soup/i, "🍲"], [/chicken 65|fry|fried|65/i, "🍗"],
  [/chicken/i, "🍗"], [/mutton/i, "🍖"], [/fish/i, "🐟"], [/egg/i, "🍳"], [/paneer|tikka/i, "🧀"],
  [/dal|curry|masala|salan|makhani|chole/i, "🍛"], [/potato/i, "🍟"], [/salad|bowl|yogurt/i, "🥗"],
  [/waffle/i, "🧇"], [/cheesecake|pastry|velvet/i, "🍰"], [/brownie/i, "🍫"], [/tiramisu/i, "🍮"],
  [/jamun|rasmalai|meetha|kesari|kulfi/i, "🍮"], [/ice cream/i, "🍨"], [/burger/i, "🍔"],
];

const CUISINE = {
  "north indian": { emoji: "🍛", from: "#fb923c", to: "#dc2626" },
  "south indian": { emoji: "🥞", from: "#facc15", to: "#ea580c" },
  chinese: { emoji: "🥡", from: "#f87171", to: "#be123c" },
  italian: { emoji: "🍕", from: "#4ade80", to: "#0f766e" },
  biryani: { emoji: "🍚", from: "#fbbf24", to: "#b45309" },
  "street food": { emoji: "🌮", from: "#fb7185", to: "#c026d3" },
  desserts: { emoji: "🧁", from: "#f9a8d4", to: "#a855f7" },
  healthy: { emoji: "🥗", from: "#86efac", to: "#16a34a" },
  "fast food": { emoji: "🍔", from: "#fcd34d", to: "#f97316" },
  cafe: { emoji: "☕", from: "#d6b38a", to: "#78350f" },
};

export const cuisineStyle = (cuisine) => CUISINE[cuisine] || { emoji: "🍽️", from: "#fdba74", to: "#f97316" };

export function dishEmoji(name = "", cuisine) {
  for (const [re, e] of DISH_EMOJI) if (re.test(name)) return e;
  return cuisineStyle(cuisine).emoji;
}

export const gradient = (cuisine) => {
  const c = cuisineStyle(cuisine);
  return { backgroundImage: `linear-gradient(135deg, ${c.from}, ${c.to})` };
};

export const softGradient = (cuisine) => {
  const c = cuisineStyle(cuisine);
  return { backgroundImage: `linear-gradient(135deg, ${c.from}22, ${c.to}33)` };
};

export const rupee = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

export const initials = (name = "") =>
  name.replace(/[^\p{L}\s]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");

const AVATAR_COLORS = ["#f97316", "#8b5cf6", "#0ea5e9", "#10b981", "#ec4899", "#eab308", "#6366f1", "#14b8a6"];
export const avatarColor = (seed = "") => {
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
};

export const etaText = (eta) => (!eta ? "" : eta.low === eta.high ? `${eta.low} min` : `${eta.low}–${eta.high} min`);

export const titleCase = (s = "") => s.replace(/\b\w/g, (c) => c.toUpperCase());
