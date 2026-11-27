import { z } from "zod";
import { CUISINES, TAGS } from "./vocab.js";

const num = z.number().finite().nonnegative().nullable().catch(null);

// Lenient: unknown cuisines/tags are dropped rather than failing the whole parse.
export const filtersSchema = z.object({
  isVeg: z.boolean().nullable().catch(null).default(null),
  maxPrice: num.default(null),
  minPrice: num.default(null),
  cuisines: z.array(z.string()).catch([]).default([]).transform((a) => [...new Set(a.map((s) => s.toLowerCase().trim()).filter((s) => CUISINES.includes(s)))]),
  tags: z.array(z.string()).catch([]).default([]).transform((a) => [...new Set(a.map((s) => s.toLowerCase().trim()).filter((s) => TAGS.includes(s)))]),
  keywords: z.array(z.string()).catch([]).default([]).transform((a) => [...new Set(a.map((s) => s.toLowerCase().trim()).filter((s) => s.length >= 2))].slice(0, 5)),
  maxEtaMin: num.default(null),
  sort: z.enum(["price_asc", "price_desc", "rating", "eta"]).nullable().catch(null).default(null),
});

export const emptyFilters = () => filtersSchema.parse({});
