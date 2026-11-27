import { CUISINES, TAGS } from "./vocab.js";
import { filtersSchema } from "./schema.js";

const SYSTEM = `You convert a food-delivery search query into JSON filters.
Schema:
{
  "isVeg": boolean | null,          // true for veg/vegetarian, false for non-veg or meat/egg/fish, else null
  "maxPrice": number | null,        // rupees, per item
  "minPrice": number | null,
  "cuisines": string[],             // ONLY from: ${JSON.stringify(CUISINES)}
  "tags": string[],                 // ONLY from: ${JSON.stringify(TAGS)}
  "keywords": string[],             // specific dish words, e.g. ["biryani"], ["paneer"]; never generic words like "food"
  "maxEtaMin": number | null,       // delivery time limit in minutes ("fast"/"quick" = 30)
  "sort": "price_asc" | "price_desc" | "rating" | "eta" | null
}
Output ONLY JSON. No prose.

Examples:
Query: spicy veg under 200
{"isVeg":true,"maxPrice":200,"minPrice":null,"cuisines":[],"tags":["spicy"],"keywords":[],"maxEtaMin":null,"sort":null}
Query: something sweet in 20 min
{"isVeg":null,"maxPrice":null,"minPrice":null,"cuisines":[],"tags":["sweet"],"keywords":[],"maxEtaMin":20,"sort":null}
Query: cheap chicken biryani
{"isVeg":false,"maxPrice":null,"minPrice":null,"cuisines":["biryani"],"tags":[],"keywords":["chicken","biryani"],"maxEtaMin":null,"sort":"price_asc"}`;

export const llmEnabled = () => Boolean(process.env.LLM_API_KEY && process.env.LLM_BASE_URL && process.env.LLM_MODEL);

// Throws on any failure; the caller falls back to the rule parser.
export async function llmParse(query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(`${process.env.LLM_BASE_URL.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.LLM_API_KEY}` },
      body: JSON.stringify({
        model: process.env.LLM_MODEL,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `Query: ${String(query).slice(0, 200)}` },
        ],
      }),
    });
    if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content || "";
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("LLM returned no JSON");
    const result = filtersSchema.safeParse(JSON.parse(match[0]));
    if (!result.success) throw new Error("LLM JSON failed validation");
    return result.data;
  } finally {
    clearTimeout(timer);
  }
}
