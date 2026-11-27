import { Router } from "express";
import { auth } from "../middleware/auth.js";
import { allow } from "../middleware/allow.js";
import { validate, ah } from "../middleware/validate.js";
import * as c from "../controllers/orderController.js";

const r = Router();
r.use(auth);
r.post("/", allow("customer"), validate(c.placeSchema), ah(c.place));
r.get("/mine", ah(c.mine));
r.get("/:id", ah(c.getOne));
r.patch("/:id/status", validate(c.statusSchema), ah(c.changeStatus));
export default r;
