//src/services/openAiExecutor.ts:
import { createBranch, writeFile, createMergeRequest, pushLocalChanges, switchBranch } from "../controllers/gitlabController.js";
import { BadRequest } from "../errors/index.js";
import { StatusCodes } from "http-status-codes";
import { findSfiaSkills } from "../controllers/sfiaController.js";
import { writeLocalFile, readLocalFile, readLocalDocs, deleteFromDocs, moveOrRename, clearDocs, listWorkspace } from "../controllers/localFileControllers.js";
import fs from 'fs/promises'
import { userDocsService } from "./userDocsService.js";
import { APIError } from "../errors/index.js";
import { readUserDocsFile, writeUserDocsFile } from "../controllers/userDocsController.js";


export const executeToolCall = async (toolName: string, params: Record<string, any>,  ctx?: { username?: string }) => {
  switch (toolName) {

    case "create_branch":
      if (!params.branch)
        return { success: false, error: "Missing 'branch' parameter" };
      return await createBranch(params.branch);

    case "write_file":
      if (!params.path || !params.content || !params.branch)
        return { success: false, error: "Missing path, content, or branch" };

      return await writeFile({
        path: params.path,
        content: params.content,
        branch: params.branch
      })

    case "create_merge_request":
      if (!params.sourceBranch || !params.targetBranch || !params.title)
        return { success: false, error: "Missing merge request parameters" };

      return await createMergeRequest({
        sourceBranch: params.sourceBranch,
        targetBranch: params.targetBranch,
        title: params.title,
        description: params.description
      });

    case "get_sfia_skills":
      return {
        success: true,
        result: findSfiaSkills({ codes: params.codes, names: params.names })
      };

    case "write_local_file": {
      return await writeLocalFile({
        filename: params.filename,
        content: params.content
      });
    }

    case "read_local_file": {
      return await readLocalFile({
        path: params.path
      });
    }

    case "read_local_docs": {
      return await readLocalDocs({
        subPath: params.subPath
      });
    }

    case "delete_from_docs": {
      console.log(params.targetPath)
      return await deleteFromDocs({
        targetPath: params.targetPath
      });
    }

    case "clear_docs": {
      return await clearDocs();
    }

    case "move_or_rename": {
      return await moveOrRename({
        from: params.from,
        to: params.to
      });
    }

    case "push_local_changes":
      if (!params.commitMessage)
        return { success: false, error: "Missing branch or commitMessage" };

      return await pushLocalChanges({
        commitMessage: params.commitMessage
      })
    
    case "switch_branch":
      if (!params.branch)
        return { success: false, error: "Missing 'branch' parameter" };

      return await switchBranch(params.branch);

    case "read_user_docs_file": {
      if (!ctx?.username) {
        throw new APIError("User context missing", StatusCodes.UNAUTHORIZED);
      }

      const docs = userDocsService({ username: ctx.username });
      return await docs.readFile(params.path);
    }

    case "write_user_docs_file": {
      if (!ctx?.username) {
        throw new APIError("User context missing", StatusCodes.UNAUTHORIZED);
      }

      const docs = userDocsService({ username: ctx.username });
      return await docs.writeFile(params.path, params.content);
    }

    case "list_workspace": {
      return await listWorkspace({
        subPath: params.subPath
      });
    }

    default:
      return { success: false, error: `Unknown tool: ${toolName}` };
  }
}