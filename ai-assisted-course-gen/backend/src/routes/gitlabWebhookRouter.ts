//src/routes/gitlabWebhookRouter.ts
import { Router } from "express";
import { processAIUpdateRequest } from "../services/aiUpdateService.js";

const router = Router();

router.post("/gitlab/issue", async (req, res) => {
    console.log("==> GitLab webhook triggered");
    console.log("RAW EVENT:", JSON.stringify(req.body, null, 2));
    const event = req.body;

    if (
        event.object_kind !== "issue" ||
        event.object_attributes.action !== "open"
    ) {
        return res.json({ ignored: true });
    }

    const title = event.object_attributes.title;
    const description = event.object_attributes.description;

    console.log("Webhook issue title:", title);

    if (!title.startsWith("AI UPDATE REQUEST")) {
        return res.json({ ignored: true });
    }

    console.log("Processing AI update request...");
    await processAIUpdateRequest({ title, description });
    console.log("AI update processed");
    
    return res.json({ success: true });
});

export default router;
