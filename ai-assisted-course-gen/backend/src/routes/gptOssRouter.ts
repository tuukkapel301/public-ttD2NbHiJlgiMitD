import { Router } from "express";
import { runGptOssChat } from "../controllers/gptOssController.js";

const router = Router();

router.post("/gpt-oss", async (req, res, next) => {
    const { prompt } = req.body;

    if (!prompt) {
      return res.status(400).json({ error: "Missing prompt" });
    }

    const result = await runGptOssChat(prompt);

    res.json({ result });
});

export default router;
