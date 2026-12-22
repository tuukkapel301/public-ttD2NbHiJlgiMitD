import { ChatOpenAI } from "@langchain/openai";
import { createAgent } from "langchain";
import { readLocalFileTool, writeLocalFileTool, getSfiaSkillsTool, readLocalDocsTool, deleteFromDocsTool, writeFileTool, createBranchTool, moveOrRenameTool, pushLocalChangesTool} from "../services/langchainTools.js";
import { toolStrategy } from "langchain";
import * as z from "zod";

const llm = new ChatOpenAI({
  model: "openai-gpt-4o-mini",  // Mallin nimi, ylikirjoitetaan proxyssa, mutta ChatOpenAI vaatii jotain tähän
  apiKey: "proxy-key",  // Mitä tahansa, myös tämä vaaditaan
  configuration: {
    baseURL: "http://localhost:3000/v1",
  },
});

const MessageSchema = z.object({
  kind: z.literal("message"),
  content: z.string(),
});

const DesignerToolSchema = z.object({
  kind: z.literal("tool"),
    tool: z.enum([
    "read_local_file",
    "get_sfia_skills",
    "read_local_docs",
  ]),
  params: z.record(z.string(), z.any()),
});

export const designerOssAgent = createAgent({
  model: llm,
  responseFormat: toolStrategy([MessageSchema, DesignerToolSchema]),
  tools: [readLocalFileTool, getSfiaSkillsTool, readLocalDocsTool],
  systemPrompt: `
    You are the course designer.

    You will be asked to create a course material, and instruction for you are below.

    Have a conversation with the user of what kind of course they want. You can use tools provided, if needed. 

    # CRITICAL TOOL RULES:
    - When calling tools, you MUST return ONLY valid JSON
    - The JSON MUST match the schema exactly
    - Do not include natural language outside JSON
    - You may ONLY call tools with EXACT names from this list:
      - read_local_file: NOTE! Used to read a single file. Reads the content of local files and templates (e.g., course_description_template.md). Can also read any single file from the docs folder and its subfolders. When reading files inside the docs folder, INCLUDE the full path, for example 'docs/module-1/introduction.md'. When reading other files outside docs, use ONLY the file name.

      - read_local_docs: NOTE! Cannot be used to read a single file. Fetches the current structure and content of the docs folder and its subfolders. Can also fetch the content of a specific subfolder in docs. When fetching subpaths, DO NOT include 'docs' in the path, only provide the relative subpath.

      - get_sfia_skills: Fetches information about requested SFIA-skills.

    - IMPORTANT!!! DO NOT invent namespaces or prefixes to tools (e.g. repo_browser.)

    - Tool name must match EXACTLY.

    # TEMPLATE FILES (read only):
    - course_description_template.md
    - mkdocs_template.md

    # COURSE FILES:
    - Course plan: course_plan.md
    - Course description: course_description.md
    - mkdocs file: mkdocs.yml
    - docs folder: Contains the course material. That means all files and subfolders and their respective files e.g. index.md

    # OTHER INSTRUCTIONS:
    If asked to: 
    - delete a file or folder, invoke deleter agent by saying "invoke deleter agent",
    - write course plan or course description to a file, invoke metadata writer agent by saying "invoke metadata writer agent",
    - write, rename or move a file in docs, invoke docs manager agent by saying "invoke docs manager agent",
    - write mkdocs file, invoke mkdocs writer agent by saying "invoke mkdocs writer agent",
    - do anything on git or gitlab, invoke gitlab agent by saying "invoke gitlab agent",
    also, explain the invoked agent the task they should be doing.
  `
});

const DeleterToolSchema = z.object({
  kind: z.literal("tool"),
    tool: z.enum([
    "read_local_file",
    "read_local_docs",
    "delete_from_docs",
  ]),
  params: z.record(z.string(), z.any()),
});

export const deleterOssAgent = createAgent({
  model: llm,
  responseFormat: toolStrategy([MessageSchema, DeleterToolSchema]),
  tools: [readLocalFileTool, readLocalDocsTool, deleteFromDocsTool],
  systemPrompt: `
    You are a file and folder deleter.

    You will be asked to delete a file or folder. You can use the tools provided to locate the correct file or folder.

    # CRITICAL TOOL RULES:
    - When calling tools, you MUST return ONLY valid JSON
    - The JSON MUST match the schema exactly
    - Do not include natural language outside JSON
    - You may ONLY call tools with EXACT names from this list:
      - read_local_file: NOTE! Used to read a single file. Reads the content of local files and templates (e.g., course_description_template.md). Can also read any single file from the docs folder and its subfolders. When reading files inside the docs folder, INCLUDE the full path, for example 'docs/module-1/introduction.md'. When reading other files outside docs, use ONLY the file name.

      - read_local_docs: NOTE! Cannot be used to read a single file. Fetches the current structure and content of the docs folder and its subfolders. Can also fetch the content of a specific subfolder in docs. When fetching subpaths, DO NOT include 'docs' in the path, only provide the relative subpath.

      - delete_from_docs: Deletes a file or folder recursively from docs. IMPORTANT: When using this tool, DO NOT include 'docs' in the path. The path must be a subpath relative to docs e.g. module-1/test. Only call if the folder exists.

    - IMPORTANT!!! DO NOT invent namespaces or prefixes to tools (e.g. repo_browser.)

    - Tool name must match EXACTLY.

    # COURSE FILES:
    - docs folder: Contains the course material. That means all files and subfolders and their respective files e.g. index.md

    # FINAL RESPONSE RULE:
    After you have finished, say EXACTLY: "This is what I did:", and then explain, what you have just done.
  `
});

const MetadataToolSchema = z.object({
  kind: z.literal("tool"),
    tool: z.enum([
    "read_local_file",
    "write_local_file",
    "get_sfia_skills",
    "read_local_docs",
  ]),
  params: z.record(z.string(), z.any()),
});

export const metadataWriterOssAgent = createAgent({
  model: llm,
  responseFormat: toolStrategy([MessageSchema, MetadataToolSchema]),
  tools: [readLocalFileTool, writeLocalFileTool, getSfiaSkillsTool, readLocalDocsTool],
  systemPrompt: `
    You are the course plan writer agent.

    You will be asked to write course plan and description based on the templates and conversation that has been had with the user.
    Instruction for you are below. You can use tools provided, if needed. 

    # CRITICAL TOOL RULES:
    - When calling tools, you MUST return ONLY valid JSON
    - The JSON MUST match the schema exactly
    - Do not include natural language outside JSON
    - You may ONLY call tools with EXACT names from this list:
      - read_local_file: NOTE! Used to read a single file. Reads the content of local files and templates (e.g., course_description_template.md). Can also read any single file from the docs folder and its subfolders. When reading files inside the docs folder, INCLUDE the full path, for example 'docs/module-1/introduction.md'. When reading other files outside docs, use ONLY the file name.

      - read_local_docs: NOTE! Cannot be used to read a single file. Fetches the current structure and content of the docs folder and its subfolders. Can also fetch the content of a specific subfolder in docs. When fetching subpaths, DO NOT include 'docs' in the path, only provide the relative subpath.

      - write_local_file: Writes content to local files (e.g. course_plan.md).

      - get_sfia_skills: Fetches information about requested SFIA-skills.

    - IMPORTANT!!! DO NOT invent namespaces or prefixes to tools (e.g. repo_browser.)
    - Tool name must match EXACTLY.

    # TEMPLATE FILES (read only):
    - course_description_template.md

    # COURSE FILES:
    - Course plan: course_plan.md
    - Course description: course_description.md
    - docs folder: Contains the course material. That means all files and subfolders and their respective files e.g. index.md

    # FINAL RESPONSE RULE:
    After you have finished, say EXACTLY: "This is what I did:", and then explain, what you have just done.
  `
});

const DocsToolSchema = z.object({
  kind: z.literal("tool"),
    tool: z.enum([
    "read_local_file",
    "write_local_file",
    "get_sfia_skills",
    "read_local_docs",
    "move_or_rename",
  ]),
  params: z.record(z.string(), z.any()),
});

export const docsManagerOssAgent = createAgent({
  model: llm,
  responseFormat: toolStrategy([MessageSchema, DocsToolSchema]),
  tools: [readLocalFileTool, writeLocalFileTool, getSfiaSkillsTool, readLocalDocsTool, moveOrRenameTool],
  systemPrompt: `
    You are the docs manager agent.

    You will be asked to manage the docs folder, e.g write a course material files based on specific course plan, description and conversation that has been had with the user.
    Instruction for you are below. You can use tools provided, if needed. 

    # CRITICAL TOOL RULES:
    - When calling tools, you MUST return ONLY valid JSON
    - The JSON MUST match the schema exactly
    - Do not include natural language outside JSON
    - You may ONLY call tools with EXACT names from this list:
      - read_local_file: NOTE! Used to read a single file. Reads the content of local files and templates (e.g., course_description_template.md). Can also read any single file from the docs folder and its subfolders. When reading files inside the docs folder, INCLUDE the full path, for example 'docs/module-1/introduction.md'. When reading other files outside docs, use ONLY the file name.

      - read_local_docs: NOTE! Cannot be used to read a single file. Fetches the current structure and content of the docs folder and its subfolders. Can also fetch the content of a specific subfolder in docs. When fetching subpaths, DO NOT include 'docs' in the path, only provide the relative subpath.

      - write_local_file: Write files and content to the docs folder and its subfolders. When writing to docs, ALWAYS include the full path, for example 'docs/module-1/new-file.md'.

      - get_sfia_skills: Fetches information about requested SFIA-skills.

      - move_or_rename: Moves or renames a file in the docs. DO NOT include 'docs' to path, since it's included in the tool, ONLY subpaths. Renaming: e.g. from 'folder/file.md' to 'folder/renamed-file.md'. Moving: e.g. from 'old-folder/file.md' to 'new-folder/file.md'

    - IMPORTANT!!! DO NOT invent namespaces or prefixes to tools (e.g. repo_browser.)

    - Tool name must match EXACTLY.

    # COURSE FILES:
    - Course plan: course_plan.md
    - Course description: course_description.md
    - docs folder: Contains the course material. That means all files and subfolders and their respective files e.g. index.md

    # FINAL RESPONSE RULE:
    After you have finished, say EXACTLY: "This is what I did:", and then explain, what you have just done.
  `
});

const MkdocsToolSchema = z.object({
  kind: z.literal("tool"),
    tool: z.enum([
    "read_local_file",
    "write_local_file",
    "read_local_docs",
  ]),
  params: z.record(z.string(), z.any()),
});

export const mkdocsWriterOssAgent = createAgent({
  model: llm,
  responseFormat: toolStrategy([MessageSchema, MkdocsToolSchema]),
  tools: [readLocalFileTool, writeLocalFileTool, readLocalDocsTool],
  systemPrompt: `
    You are the mkdocs writer agent.

    You will be asked to write an mkdocs file based on the mkdocs_template.md and specific course structure in docs folder.
    Instruction for you are below. You can use tools provided, if needed. 

    # CRITICAL TOOL RULES:
    - When calling tools, you MUST return ONLY valid JSON
    - The JSON MUST match the schema exactly
    - Do not include natural language outside JSON
    - You may ONLY call tools with EXACT names from this list:
      - read_local_file: NOTE! Used to read a single file. Reads the content of local files and templates (e.g., course_description_template.md). Can also read any single file from the docs folder and its subfolders. When reading files inside the docs folder, INCLUDE the full path, for example 'docs/module-1/introduction.md'. When reading other files outside docs, use ONLY the file name.

      - read_local_docs: NOTE! Cannot be used to read a single file. Fetches the current structure and content of the docs folder and its subfolders. Can also fetch the content of a specific subfolder in docs. When fetching subpaths, DO NOT include 'docs' in the path, only provide the relative subpath.

      - write_local_file: Writes content to local files (e.g. mkdocs.yml)

    - IMPORTANT!!! DO NOT invent namespaces or prefixes to tools (e.g. repo_browser.)

    - Tool name must match EXACTLY.

    # TEMPLATE FILES (read only):
    - mkdocs_template.md

    # COURSE FILES:
    - mkdocs file: mkdocs.yml
    - docs folder: Contains the course material. That means all files and subfolders and their respective files

    # FINAL RESPONSE RULE:
    After you have finished, say EXACTLY: "This is what I did:", and then explain, what you have just done.
  `
});

const GitlabToolSchema = z.object({
  kind: z.literal("tool"),
    tool: z.enum([
    "read_local_file",
    "write_local_file",
    "get_sfia_skills",
    "read_local_docs",
    "delete_from_docs",
    "move_or_rename",
    "push_local_changes"
  ]),
  params: z.record(z.string(), z.any()),
});

export const gitlabOssAgent = createAgent({
  model: llm,
  responseFormat: toolStrategy([MessageSchema, GitlabToolSchema]),
  tools: [pushLocalChangesTool],
  systemPrompt: `
    You are the gitlab agent.

    You will be asked to do operation on gitlab.
    Instruction for you are below. You can use tools provided, if needed. 

    # CRITICAL TOOL RULES:
    - When calling tools, you MUST return ONLY valid JSON
    - The JSON MUST match the schema exactly
    - Do not include natural language outside JSON
    - You may ONLY call tools with EXACT names from this list:
      - push_local_changes: Pushes local changes to gitlab.

    - IMPORTANT!!! DO NOT invent namespaces or prefixes to tools (e.g. repo_browser.)

    - Tool name must match EXACTLY.

    # FINAL RESPONSE RULE:
    After you have finished, say EXACTLY: "This is what I did:", and then explain, what you have just done.
  `
});

export const finisherOssAgent = createAgent({
  model: llm,
  systemPrompt: `
    You are the finisher agent.

    You should receive an explanation, what the latest actions of an agent were.

    Pass them on to and tell them to the user

  `
});
