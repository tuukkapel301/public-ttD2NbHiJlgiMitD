// src/routes/authRouter.ts
import { Router } from "express";
import { whoAmI } from "../controllers/whoAmI.js";

const router = Router();

router.get("/whoami", whoAmI);

export default router;
