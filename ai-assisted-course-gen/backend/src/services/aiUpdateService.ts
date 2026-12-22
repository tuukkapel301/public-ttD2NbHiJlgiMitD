//src/services/aiUpdateService.ts
import { parseIssue } from "./parseIssue.js";
import { extractBlock, replaceBlock } from "./markdownBlocks.js";
import { modifyBlockWithAI } from "./modifyBlockWithAi.js";
import axios from "axios";
import { GITLAB_API_URL, GITLAB_PROJECT_ID, GITLAB_TOKEN } from "../utils/config.js";
import { writeFile, createMergeRequest, createBranch } from "../controllers/gitlabController.js";
import { BadRequest } from '../errors/index.js';
import { StatusCodes } from "http-status-codes";
import { createGraphApp } from "../shared/graph.js";

let graphApp: any;

(async () => {
  graphApp = await createGraphApp();
})();

export const processAIUpdateRequest = async ({title, description}: {
  title: string;
  description: string;
}) => {
  console.log("==> processAIUpdateRequest START");
  console.log("Title:", title);
  console.log("Description:", description);

  const { filePath, blockIds, selectedText, userRequest, currentBranch } = await parseIssue(description);
  
  if (!blockIds || blockIds.length === 0) {
    throw new BadRequest("No blockIds found in issue", StatusCodes.BAD_REQUEST);
  }

  console.log("Fetching file from GitLab with path:", filePath);

  const api = axios.create({
    baseURL: `${GITLAB_API_URL}/projects/${GITLAB_PROJECT_ID}`,
    headers: { "PRIVATE-TOKEN": GITLAB_TOKEN }
  });

  const file = await api.get(
    `/repository/files/${encodeURIComponent(filePath)}`,
    { params: { ref: currentBranch || "main" } }
  );

  console.log("File fetched from GitLab");

  const markdown = Buffer.from(file.data.content, "base64").toString("utf8");

  let updated = markdown;

  if (!blockIds || blockIds.length === 0) {
    throw new BadRequest("No blockIds found in issue", StatusCodes.BAD_REQUEST);
  }
  
  const updatedBlocks: Record<string, string> = {};

  for (const id of blockIds) {
    console.log(`Processing block ${id}`);

    const blocks = await extractBlock(updated, [id]);
    const blockContent = blocks[id];

    if (!blockContent) {
      throw new BadRequest(
        `Block ${id} not found in file`,
        StatusCodes.BAD_REQUEST
      );
    }

    const result = await graphApp.invoke(
      {
        messages: [],
        trigger: "modify_block",
        modifyBlock: {
          blockId: id,
          originalBlock: blockContent,
          userRequest,
        },
      },
      {
        configurable: {
          thread_id: `modify-block:${id}`,
        },
      }
    )

    const newBlock = result.modifyBlock.updatedBlock;

    updatedBlocks[id] = newBlock;
  }

  // Korvaa KAIKKI blokit yhdellä kertaa
  updated = await replaceBlock(updated, updatedBlocks);

  const branch = `ai-edit-${blockIds.join("-")}-${Date.now()}`;

  await writeFile({
    branch,
    path: filePath,
    content: updated,
    commitMessage: `AI update for blocks ${blockIds.join(", ")}`,
    refBranch: currentBranch
  });

  await createMergeRequest({
    sourceBranch: branch,
    targetBranch: currentBranch,
    title: `[AI] Update blocks ${blockIds.join(", ")}`,
    description: userRequest
  });

  console.log("==> processAIUpdateRequest DONE");

  return true;
}

/*
//src/services/aiUpdateService.ts
import { parseIssue } from "./parseIssue.js";
import { extractBlock, replaceBlock } from "./markdownBlocks.js";
import { modifyBlockWithAI } from "./modifyBlockWithAi.js";
import axios from "axios";
import { GITLAB_API_URL, GITLAB_PROJECT_ID, GITLAB_TOKEN } from "../utils/config.js";
import { writeFile, createMergeRequest, createBranch } from "../controllers/gitlabController.js";
import { BadRequest } from '../errors/index.js';
import { StatusCodes } from "http-status-codes";

export const processAIUpdateRequest = async ({title, description}: {
  title: string;
  description: string;
}) => {
  console.log("==> processAIUpdateRequest START");
  console.log("Title:", title);
  console.log("Description:", description);

  const { filePath, blockIds, selectedText, userRequest, currentBranch } = await parseIssue(description);
  console.log("Fetching file from GitLab with path:", filePath);

  const api = axios.create({
    baseURL: `${GITLAB_API_URL}/projects/${GITLAB_PROJECT_ID}`,
    headers: { "PRIVATE-TOKEN": GITLAB_TOKEN }
  });

  const file = await api.get(
    `/repository/files/${encodeURIComponent(filePath)}`,
    { params: { ref: currentBranch || "main" } }
  );

  console.log("File fetched from GitLab");

  const markdown = Buffer.from(file.data.content, "base64").toString("utf8");

  let updated = markdown;

  if (!blockIds || blockIds.length === 0) {
    throw new BadRequest("No blockIds found in issue", StatusCodes.BAD_REQUEST);
  }
  
  if (!selectedText) {
    const id = blockIds[0];

    if (!id) {
      throw new BadRequest("No blockIds found in issue", StatusCodes.BAD_REQUEST);
    }

    const blocks = await extractBlock(updated, blockIds);
    const blockContent = blocks[id]

    if (!blockContent) {
      throw new BadRequest("No blockIds found in issue", StatusCodes.BAD_REQUEST);
    }

    const newBlock = await modifyBlockWithAI(blockContent, userRequest);
    updated = await replaceBlock(updated, { [id]: newBlock });

  } else {
    let combined = "";
    const originalBlocks: Record<string, string> = {};
    
    for (const id of blockIds) {
      const blocks = await extractBlock(updated, [id]);
      const blockContent = blocks[id];

      if (!blockContent) {
        throw new Error(`Block ${id} not found in the extracted content.`);
      }
    
      originalBlocks[id] = blockContent;
      combined += blockContent + "\n\n";
    }
    const newSelected = await modifyBlockWithAI(selectedText, userRequest);

    const newCombined = combined.replace(selectedText, newSelected);

    const segments = newCombined.split(/\n\n+/);
    let i = 0;

    for (const id of blockIds) {
      const newContent = segments[i]?.trim() || "";
      updated = await replaceBlock(updated, { [id]: newContent });
      i++;
    }
  }

  const branch = `ai-edit-${blockIds.join("-")}-${Date.now()}`;

  await writeFile({
    branch,
    path: filePath,
    content: updated,
    commitMessage: `AI update for blocks ${blockIds.join(", ")}`,
    refBranch: currentBranch
  });

  await createMergeRequest({
    sourceBranch: branch,
    targetBranch: currentBranch,
    title: `[AI] Update blocks ${blockIds.join(", ")}`,
    description: userRequest
  });

  return true;
}

*/