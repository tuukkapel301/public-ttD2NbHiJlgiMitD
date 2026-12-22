// src/services/langchainTools.ts

import { tool } from "langchain";
import * as z from "zod";
import { executeToolCall } from "./openAiExecutor.js";

export const createBranchTool = tool(
  async ({ branch }) =>
    executeToolCall("create_branch", { branch }),
  {
    name: "create_branch",
    description: "Creates a new GitLab branch",
    schema: z.object({ branch: z.string() }),
  }
);

export const writeFileTool = tool(
  async ({ path, content, branch }) =>
    executeToolCall("write_file", { path, content, branch }),
  {
    name: "write_file",
    description: "Writes a file into GitLab",
    schema: z.object({
      path: z.string(),
      content: z.string(),
      branch: z.string(),
    }),
  }
);

export const createMergeRequestTool = tool(
  async ({ sourceBranch, targetBranch, title, description }) =>
    executeToolCall("create_merge_request", {
      sourceBranch,
      targetBranch,
      title,
      description,
    }),
  {
    name: "create_merge_request",
    description: "Create GitLab merge request",
    schema: z.object({
      sourceBranch: z.string(),
      targetBranch: z.string(),
      title: z.string(),
      description: z.string().optional(),
    }),
  }
);

export const getSfiaSkillsTool = tool(
  async ({ codes, names }) =>
    executeToolCall("get_sfia_skills", { codes, names }),
  {
    name: "get_sfia_skills",
    description: "Fetch SFIA skills using codes or names",
    schema: z.object({
      codes: z.array(z.string()).nullable(),
      names: z.array(z.string()).nullable(),
    }),
  }
);

export const readLocalFileTool = tool(
  async ({ path }) => executeToolCall("read_local_file", { path }),
  {
    name: "read_local_file",
    description: "NOTE! Used to read a single file. Reads the content of local files and templates (e.g., course_description_template.md). Can also read any single file from the docs folder and its subfolders. When reading files inside the docs folder, INCLUDE the full path, for example 'docs/module-1/introduction.md'. When reading other files outside docs, use ONLY the file name.",
    schema: z.object({ path: z.string() }),
  }
);

export const writeLocalFileTool = tool(
  async ({ filename, content }) =>
    executeToolCall("write_local_file", { filename, content }),
  {
    name: "write_local_file",
    description: "Writes content to local files. Can also write files to the docs folder and its subfolders. When writing to docs, ALWAYS include the full path, for example 'docs/module-1/new-file.md'. For files outside docs, provide ONLY the file name.",
    schema: z.object({
      filename: z.string(),
      content: z.string(),
    }),
  }
);


export const readLocalDocsTool = tool(
  async ({ subPath }) => executeToolCall("read_local_docs", { subPath }),
  {
    name: "read_local_docs",
    description: "NOTE! Cannot be used to read a single file. Fetches the current structure and content of the docs folder and its subfolders. Can also fetch the content of a specific subfolder in docs. When fetching subpaths, DO NOT include 'docs' in the path, only provide the relative subpath.",
    schema: z.object({
      subPath: z.string().optional()
    }),
  }
);

export const deleteFromDocsTool = tool(
  async ({ targetPath }) => executeToolCall("delete_from_docs", { targetPath }),
  {
    name: "delete_from_docs",
    description: "Deletes a file or folder recursively from docs. IMPORTANT: When using this tool, DO NOT include 'docs' in the path. The path must be a subpath relative to docs (e.g. 'module-1/test'). Only call if the folder exists",
    schema: z.object({
      targetPath: z.string()
    }),
  }
);

export const clearDocsTool = tool(
  async () => executeToolCall("clear_docs", {}),
  {
    name: "clear_docs",
    description: "Deletes the entire contents of the docs folder, except index.md",
  }
);

export const moveOrRenameTool = tool(
  async ({ from, to }) =>
    executeToolCall("move_or_rename", { from, to }),
  {
    name: "move_or_rename",
    description: "Moves or renames a file in the docs. DO NOT include 'docs' to path, since it's included in the tool, ONLY subpaths. Renaming: e.g. from folder/file.md to folder/renamed-file.md. Moving: e.g. from old-folder/file.md to new-folder/file.md",
    schema: z.object({
      from: z.string(),
      to: z.string(),
    }),
  }
);

export const pushLocalChangesTool = tool(
  async ({ commitMessage }) =>
    executeToolCall("push_local_changes", { commitMessage }),
  {
    name: "push_local_changes",
    description: "Pushes local changes to gitlab",
    schema: z.object({
      commitMessage: z.string(),
    }),
  }
);

export const switchBranchTool = tool(
  async ({ branch }) =>
    executeToolCall("switch_branch", { branch }),
  {
    name: "switch_branch",
    description: "Switches the local git repository to the given branch",
    schema: z.object({
      branch: z.string(),
    }),
  }
);


export const readUserDocsFileTool = (username: string) => tool(
  async ({ path }) =>
    executeToolCall("read_user_docs_file", { path }, { username }),
  {
    name: "read_user_docs_file",
    description:
      "Reads a file from the user's docs directory. Path is relative to the docs root.",
    schema: z.object({
      path: z.string(),
    }),
  }
)

export const writeUserDocsFileTool = (username: string) => tool(
  async ({ path, content }) =>
    executeToolCall("write_user_docs_file", { path, content }, { username }),
  {
    name: "write_user_docs_file",
    description:
      "Writes a file to the user's docs directory. Path is relative to the docs root.",
    schema: z.object({
      path: z.string(),
      content: z.string(),
    }),
  }
)

export const listWorkspaceTool = tool(
  async ({ subPath }) =>
    executeToolCall("list_workspace", { subPath }),
  {
    name: "list_workspace",
    description: "List files and folders (not recursively) or workspace or workspace subfolder",
    schema: z.object({
      subPath: z.string()
    }),
  }
);