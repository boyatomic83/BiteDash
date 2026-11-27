import { Router } from "express";
import { auth } from "../middleware/auth.js";
import { allow } from "../middleware/allow.js";
import { validate, ah } from "../middleware/validate.js";
import * as c from "../controllers/groupController.js";

const r = Router();
r.use(auth, allow("customer"));
r.post("/", validate(c.createSchema), ah(c.create));
r.get("/:code", ah(c.view));
r.post("/:code/items", validate(c.addSchema), ah(c.addItem));
r.patch("/:code/items/:itemId", validate(c.qtySchema), ah(c.updateItem));
r.delete("/:code/items/:itemId", ah(c.removeItem));
r.post("/:code/lock", ah(c.lock(true)));
r.post("/:code/unlock", ah(c.lock(false)));
r.post("/:code/checkout", validate(c.checkoutSchema), ah(c.checkout));
r.delete("/:code/members/me", ah(c.leave));
export default r;
