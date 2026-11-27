import { Router } from "express";
import { auth } from "../middleware/auth.js";
import { allow } from "../middleware/allow.js";
import { validate, ah } from "../middleware/validate.js";
import * as c from "../controllers/driverController.js";

const r = Router();
r.use(auth, allow("driver"));
r.post("/online", validate(c.onlineSchema), ah(c.setOnline));
r.get("/offers", ah(c.offers));
r.post("/offers/:orderId/accept", ah(c.accept));
export default r;
