//src/controllers/localFileControllers.ts
import fs from "fs/promises";
import * as fsBase from "fs"
import path from "path";
import { StatusCodes } from "http-status-codes";
import { Response, Request } from "express";
import { read } from "fs";
import { BadRequest, APIError } from '../errors/index.js'
import { addBlockIdsToMarkdown } from "./userWorkspaceController.js";
import { syncSiteNameFromIndex } from "./workspaceController.js";

const WORKSPACE_ROOT = process.env.WORKSPACE_DIR;
if (!WORKSPACE_ROOT) {
  throw new Error("WORKSPACE_DIR is not set");
}

// Workspace for local development
// const WORKSPACE_ROOT = path.resolve(process.cwd(), "../");

const DOCS_PATH = path.join(
  WORKSPACE_ROOT,
  "docs"
);

const ALLOWED_EXTENSIONS = [".md", ".yml", ".yaml", ".json", ".jsonl"];
const ROOT_ALLOWED_EXTENSIONS = [".md", ".yml", ".yaml", ".json", ".jsonl"]; 

type WorkspaceEntry = {
  name: string;
  path: string;
  type: "file" | "directory";
};

const writeLocalFile = async ({
  filename,
  content,
}: {
  filename: string;
  content: string;
}) => {
  console.log("writeLocalFile called")

  const fullPath = path.resolve(WORKSPACE_ROOT, filename);

  if (!fullPath.startsWith(WORKSPACE_ROOT)) {
    return { success: false, msg: "Security error: path traversal detected"}
  }

  const relativePath = path.relative(WORKSPACE_ROOT, fullPath)
  const pathParts = relativePath.split(path.sep)

  const isRootFile = pathParts.length === 1
  const isInDocs = pathParts[0] === "docs"

  if (!pathParts || !pathParts[0]) {
    return { success: false, msg: "Faulty path to write a file"}
  }

  const ext = path.extname(fullPath).toLowerCase();

  // Root-tiedostot
  if (isRootFile) {
    if (!ROOT_ALLOWED_EXTENSIONS.includes(ext)) {
      return {
        success: false,
        msg: `Only ${ROOT_ALLOWED_EXTENSIONS.join(", ")} files are allowed in root`,
      };
    }
  }

  // Muut kuin root → vain docs-kansioon
  if (!isRootFile && !isInDocs) {
    return {
      success: false,
      msg: "Writing is only allowed to root files or docs/",
    };
  }

  // Docs-kansion tiedostotyypit
  if (!isRootFile && isInDocs) {
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return {
        success: false,
        msg: `Only ${ALLOWED_EXTENSIONS.join(", ")} files are allowed in docs/`,
      };
    }
  }

  const dir = path.dirname(fullPath);
  await fs.mkdir(dir, { recursive: true });

  let finalContent = content
  if (ext === ".md" && isInDocs) {
    finalContent = addBlockIdsToMarkdown(content);
  }

  await fs.writeFile(fullPath, finalContent, "utf8");

  if (path.normalize(fullPath) === path.join(WORKSPACE_ROOT, "docs", "index.md")) {
    await syncSiteNameFromIndex(WORKSPACE_ROOT);
  } 
  
  return { success: true, written: fullPath };
};

const readLocalFile = async ({ path: filePath }: { path: string }) => {
  console.log("readLocalFile called")
  const resolved = path.resolve(WORKSPACE_ROOT, filePath);

  if (!resolved.startsWith(WORKSPACE_ROOT)) {
    return { success: false, msg: "Security error: attempting to read outside workspace" }
  }

  const content = await fs.readFile(resolved, "utf8");
  return { success: true, content };
};

type ReadDocsOptions = {
  subPath?: string;        
  //recursive?: boolean;     
  //includeContent?: boolean;
};

type DocNode =
  | {
      type: "file";
      name: string;
      path: string;
      content?: string;
    }
  | {
      type: "directory";
      name: string;
      path: string;
      children: DocNode[];
    };

const toPosixPath = (p: string) => p.split(path.sep).join("/");

const BASE_DOCS_PATH = path.resolve(DOCS_PATH);

const readLocalDocs = async ({ subPath }: ReadDocsOptions = {}) => {
  const recursive = true;
  const includeContent = false;

  const resolvedBase = subPath
    ? path.resolve(BASE_DOCS_PATH, subPath)
    : BASE_DOCS_PATH;

    
  // 🔐 Security check (oikea tapa)
  const relative = path.relative(BASE_DOCS_PATH, resolvedBase);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    return {
      success: false,
      msg: "Security error: attempting to read outside workspace",
    };
  }

  const stat = await fs.stat(resolvedBase);
  if (!stat.isDirectory()) {
    return { success: false, msg: "Provided path is not a directory" };
  }

  const readDir = async (dirPath: string): Promise<DocNode> => {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    const children: DocNode[] = [];

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      const relativePath = toPosixPath(
        path.relative(WORKSPACE_ROOT, fullPath)
      );

      if (entry.isDirectory()) {
        children.push(await readDir(fullPath));
      } else if (entry.isFile()) {
        const fileNode: DocNode = {
          type: "file",
          name: entry.name,
          path: relativePath,
        };

        if (includeContent) {
          fileNode.content = await fs.readFile(fullPath, "utf8");
        }

        children.push(fileNode);
      }
    }

    return {
      type: "directory",
      name: path.basename(dirPath),
      path: toPosixPath(path.relative(WORKSPACE_ROOT, dirPath)),
      children,
    };
  };

  const tree = await readDir(resolvedBase);

  return {
    success: true,
    content: tree,
  };
};

const getDocsStructure = async (req: Request, res: Response) => {
  try {
    const subPath = req.params[0]; // string | undefined

    // kevyt validointi
    if (subPath?.includes("..")) {
      return res.status(400).json({
        success: false,
        msg: "Invalid path",
      });
    }

    const opts: ReadDocsOptions = {};
    if (typeof subPath === "string" && subPath.length > 0) {
      opts.subPath = subPath;
    }

    const result = await readLocalDocs(opts);

    if (!result.success) {
      return res.status(400).json(result);
    }

    return res.json(result);
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      msg: "Failed to read docs structure",
    });
  }
};


type DeleteFromDocsOptions = { targetPath: string };

const deleteFromDocs = async ({ targetPath }: DeleteFromDocsOptions) => {
  console.log(`deleteFromDocs called with target path: ${targetPath}`);

  if (!targetPath) {
    return { success: false, msg: "targetPath is required" }
  }

  // Normalize path separators
  const normalizedTarget = path.normalize(targetPath);
  const resolved = path.resolve(DOCS_PATH, normalizedTarget);

  // Security check: must be inside /docs
  const relative = path.relative(DOCS_PATH, resolved);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    return { success: false, msg: "Security error: attempting to delete outside /docs" }
  }

  if (resolved === DOCS_PATH) {
    return { success: false, msg: "Security error: cannot delete the /docs root directory" }
  }

  const indexFilePath = path.resolve(DOCS_PATH, "index.md");
  if (resolved === indexFilePath) {
    return { success: false, msg: "Security error: docs/index.md cannot be deleted" }
  }

  let stat: fsBase.Stats;
  try {
    stat = await fs.stat(resolved); // fs = fs/promises
  } catch (err: any) {
    if (err.code === "ENOENT") {
      console.log(`Path does not exist: ${targetPath}`);
      return { success: false, message: "Path does not exist" };
    }
    return err;
  }

  if (stat.isDirectory()) {
    await fs.rm(resolved, { recursive: true, force: true });
    return { success: true, deleted: "directory", path: normalizedTarget };
  }

  if (stat.isFile()) {
    await fs.unlink(resolved);
    return { success: true, deleted: "file", path: normalizedTarget };
  }

  return { success: false, msg: "Unsupported file type" } 
}

const INDEX_FILE = "index.md";

const clearDocs = async () => {
    const entries = await fs.readdir(DOCS_PATH, { withFileTypes: true });

    if (!entries) {
      return { success: true, msg: "No entries found in the docs"}
    }

    for (const entry of entries) {
      // Ohitetaan index.md
      if (entry.isFile() && entry.name === INDEX_FILE) {
        continue;
      }

      const fullPath = path.join(DOCS_PATH, entry.name);

      if (entry.isDirectory()) {
        await fs.rm(fullPath, { recursive: true, force: true });
      } else {
        await fs.unlink(fullPath);
      }
    }

    return {
      success: true,
      message: "docs-kansio tyhjennetty (index.md säilytetty)"
    };
};

type MoveOrRenameInDocsOptions = {
  from: string; // esim "old/file.md"
  to: string;   // esim "new/file.md" TAI "folder/file.md"
};

const resolveDocsPath = (relativePath: string) => {
  const normalized = path.normalize(relativePath);
  const resolved = path.resolve(DOCS_PATH, normalized);

  const relative = path.relative(DOCS_PATH, resolved);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new APIError("Security error: path outside docs", StatusCodes.FORBIDDEN);
  }

  return resolved;
};

const moveOrRename = async ({
  from,
  to,
}: MoveOrRenameInDocsOptions) => {
  console.log("moveOrRenameInDocs called");

  if (!from || !to) {
    return { success: false, msg: "from and to are required" };
  }

  let resolvedFrom: string;
  let resolvedTo: string;

  try {
    resolvedFrom = resolveDocsPath(from);
    resolvedTo = resolveDocsPath(to);
  } catch (err: any) {
    return { success: false, msg: err.message };
  }

  if (resolvedFrom === DOCS_PATH) {
    return { success: false, msg: "Cannot move or rename docs root" };
  }

  try {
    // Varmistetaan että kohdekansio on olemassa
    await fs.mkdir(path.dirname(resolvedTo), { recursive: true });

    await fs.rename(resolvedFrom, resolvedTo);

    return {
      success: true,
      from,
      to,
    };
  } catch (err: any) {
    if (err.code === "ENOENT") {
      return { success: false, msg: "Source path does not exist" };
    }
    if (err.code === "EEXIST") {
      return { success: false, msg: "Target already exists" };
    }
    return { success: false, msg: "There was an error in moveOrRename function" };;
  }
};

type ListWorkspaceOptions = {
  subPath?: string;
};

const listWorkspace = async ({ subPath }: ListWorkspaceOptions = {}) => {
  const base = subPath
    ? path.resolve(WORKSPACE_ROOT, subPath)
    : WORKSPACE_ROOT;

  // 🔐 security check
  const relative = path.relative(WORKSPACE_ROOT, base);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    return {
      success: false,
      msg: "Security error: attempting to access outside workspace",
    };
  }

  let stat;
  try {
    stat = await fs.stat(base);
  } catch {
    return { success: false, msg: "Path does not exist" };
  }

  if (!stat.isDirectory()) {
    return { success: false, msg: "Provided path is not a directory" };
  }

  const entries = await fs.readdir(base, { withFileTypes: true });

  const result: WorkspaceEntry[] = entries.map((entry) => ({
    name: entry.name,
    type: entry.isDirectory() ? "directory" : "file",
    path: toPosixPath(
      path.relative(WORKSPACE_ROOT, path.join(base, entry.name))
    ),
  }));

  return {
    success: true,
    content: result,
  };
};

export {
  writeLocalFile,
  readLocalFile,
  readLocalDocs,
  deleteFromDocs,
  moveOrRename,
  getDocsStructure,
  clearDocs,
  listWorkspace
};
