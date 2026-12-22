import { createBranch, writeFile, createMergeRequest } from "../controllers/gitlabController.js";
import { BadRequest } from "../errors/index.js"
import { StatusCodes } from "http-status-codes";

export const executeToolCall = async (toolName: string, params: Record<string, any>) => {
  switch (toolName) {
    case "create_branch": {
      if (!params.branch) {
        return { success: false, error: "Missing 'branch' parameter" };
      }

      const result = await createBranch(params.branch);
      return result;
    }

    case "write_file": {
      if (!params.path || !params.content || !params.branch) {
        return { success: false, error: "Missing path, content, or branch" };
      }

      return await writeFile({
        path: params.path,
        content: params.content,
        branch: params.branch,
      });
    }

    case "create_merge_request": {
      if (!params.sourceBranch || !params.targetBranch || !params.title) {
        return { success: false, error: "Missing merge request parameters" };
      }

      const result = await createMergeRequest({
        sourceBranch: params.sourceBranch,
        targetBranch: params.targetBranch,
        title: params.title,
      });

      return { ...result };
    }

    default:
      return { success: false, error: `Unknown tool: ${toolName}` };
  }
}
