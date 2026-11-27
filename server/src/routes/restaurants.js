import { Router } from "express";
import { auth } from "../middleware/auth.js";
import { allow } from "../middleware/allow.js";
import { validate, ah } from "../middleware/validate.js";
import * as c from "../controllers/restaurantController.js";

const r = Router();
r.get("/", ah(c.nearby));
r.get("/mine", auth, allow("restaurant"), ah(c.getMine));
r.patch("/mine", auth, allow("restaurant"), validate(c.updateMineSchema), ah(c.updateMine));
r.get("/mine/stats", auth, allow("restaurant"), ah(c.stats));
r.get("/:id", ah(c.getOne));
export default r;
