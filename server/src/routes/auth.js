import { Router } from "express";
import rateLimit from "express-rate-limit";
import { auth } from "../middleware/auth.js";
import { validate, ah } from "../middleware/validate.js";
import { register, login, me, registerSchema, loginSchema } from "../controllers/authController.js";

const r = Router();
const limiter = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false });

r.post("/register", limiter, validate(registerSchema), ah(register));
r.post("/login", limiter, validate(loginSchema), ah(login));
r.get("/me", auth, ah(me));

export default r;
