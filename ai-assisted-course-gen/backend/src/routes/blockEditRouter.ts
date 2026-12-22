//src/routers/blockEditRouter.ts
import { Router, Request, Response } from "express";
import axios from "axios";
import { GITLAB_API_URL, GITLAB_PROJECT_ID, GITLAB_TOKEN } from "../utils/config.js";
import { BadRequest } from "../errors/index.js";
import { StatusCodes } from "http-status-codes";

const router = Router();

router.post("/request-block-edit", async (req: Request, res: Response) => {
  console.log("==> /request-block-edit CALLED");
  console.log("BODY:", req.body);
  let { blockId, filePath, userRequest, blockIds, selectedText, currentBranch } = req.body;

  if (!currentBranch) {
    return res.status(400).send({ error: "Missing branch information" });
  }

  if (!blockIds) {
    if (blockId) {
      blockIds = Array.isArray(blockId) ? blockId : [blockId];
    } else {
      blockIds = [];
    }
  }

  if (!blockIds || !filePath || !userRequest) {
    return res.status(400).send({ error: "Missing parameters" });
  }

  const api = axios.create({
    baseURL: `${GITLAB_API_URL}/projects/${GITLAB_PROJECT_ID}`,
    headers: { "PRIVATE-TOKEN": GITLAB_TOKEN }
  });
 
  console.log("Creating GitLab issue...");
  const issue = await api.post("/issues", {
    title: `AI UPDATE REQUEST — ${filePath}`,
    description: `
File: ${filePath}
Block ID(s): ${blockIds.join(", ")}

${selectedText ? `Selected text:\n${selectedText}\n` : ""}

User’s request:
"${userRequest}"

Sent from branch: ${currentBranch}

(Generated automatically from MkDocs page click)
    `
  });

  console.log("Issue created:", issue.data.web_url);

  return res.send({ success: true, issue_url: issue.data.web_url });
});

export default router;

