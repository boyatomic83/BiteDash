import { Router } from "express";
import { auth } from "../middleware/auth.js";
import { allow } from "../middleware/allow.js";
import { validate, ah } from "../middleware/validate.js";
import * as c from "../controllers/menuController.js";

const r = Router();
r.use(auth, allow("restaurant"));
r.post("/", validate(c.createSchema), ah(c.create));
r.patch("/:id", validate(c.updateSchema), ah(c.update));
r.delete("/:id", ah(c.remove));
export default r;
