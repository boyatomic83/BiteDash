import { Router } from "express";
import rateLimit from "express-rate-limit";
import { ah } from "../middleware/validate.js";
import { HttpError } from "../middleware/errorHandler.js";
import { filtersSchema } from "../services/search/schema.js";
import { parseQuery, runSearch } from "../services/search/runSearch.js";
import { pointFromQuery } from "../controllers/restaurantController.js";

const r = Router();
const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many searches, please wait a minute" },
});

r.get(
  "/",
  limiter,
  ah(async (req, res) => {
    const point = pointFromQuery(req.query);
    const q = String(req.query.q || "").slice(0, 200);
    let parsed;
    let source;
    if (req.query.filters) {
      // Explicit filters (e.g. after removing a chip) skip parsing.
      let raw;
      try {
        raw = JSON.parse(req.query.filters);
      } catch {
        throw new HttpError(400, "filters must be JSON");
      }
      parsed = filtersSchema.parse(raw);
      source = "filters";
    } else {
      if (!q.trim()) throw new HttpError(400, "Type what you're craving");
      ({ parsed, source } = await parseQuery(q));
    }
    const { relaxed, results } = await runSearch(parsed, point);
    res.json({ query: q, parsed, source, relaxed, results });
  })
);

export default r;
