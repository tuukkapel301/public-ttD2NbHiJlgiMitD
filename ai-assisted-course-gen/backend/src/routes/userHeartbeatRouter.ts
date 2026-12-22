// routes/userHeartbeatRouter.ts
import { Router } from "express";
import { userAuth } from "../middleware/authUser.js";
import { beat } from "../services/userHeartbeatService.js";

const router = Router();

router.post("/", userAuth, (req, res) => {
  const username = req.session.user!.username;
  beat(username);
  res.json({ ok: true });
});

export default router;
