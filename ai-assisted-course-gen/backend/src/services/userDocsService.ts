// src/services/userDocsService.ts
import fs from "fs/promises";
import path from "path";
import { APIError } from "../errors/index.js";
import { StatusCodes } from "http-status-codes";
import { addBlockIdsToMarkdown } from "../controllers/userWorkspaceController.js";
import { syncSiteNameFromIndex } from "../controllers/workspaceController.js";

const WORKSPACE_ROOT = process.env.WORKSPACE_DIR;
if (!WORKSPACE_ROOT) {
  throw new Error("WORKSPACE_DIR is not set");
}

// Workspace for local development
// const WORKSPACE_ROOT = path.resolve(process.cwd(), "../");

const resolveUserDocsPath = (username: string, userPath: string) => {
  const root = path.join(WORKSPACE_ROOT, "users", username, "docs");
  const resolved = path.resolve(root, userPath);

  if (!resolved.startsWith(root)) {
    throw new APIError("Path traversal detected", StatusCodes.FORBIDDEN);
  }

  return resolved;
};

export const userDocsService = (ctx: { username: string }) => {
  if (!ctx?.username) {
    throw new APIError("User context missing", StatusCodes.INTERNAL_SERVER_ERROR);
  }
  const userWorkspace = path.join(WORKSPACE_ROOT, "users", ctx.username);

  return {
    async writeFile(filename: string, content: string) {
      const fullPath = resolveUserDocsPath(ctx.username, filename);

      await fs.mkdir(path.dirname(fullPath), { recursive: true });

      let finalContent = content;

      const ext = path.extname(fullPath).toLowerCase();
      if (ext === ".md") {
        finalContent = addBlockIdsToMarkdown(content);
      }

      await fs.writeFile(fullPath, finalContent, "utf8");

      if (path.normalize(fullPath) === path.join(userWorkspace, "docs", "index.md")) {
        await syncSiteNameFromIndex(userWorkspace);
      }

      return { written: filename };
    },

    async readFile(filePath: string) {
      const fullPath = resolveUserDocsPath(ctx.username, filePath);
      const content = await fs.readFile(fullPath, "utf8");

      return { content };
    },
  };
};
