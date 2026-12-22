// src/services/workspaceController.ts
import fs from "fs/promises";
import path from "path";
import { addBlockIdsToMarkdown } from "./userWorkspaceController.js";
import YAML from "yaml";

// Workspace for local development
// const WORKSPACE_ROOT = path.resolve(process.cwd(), ("../"))

const WORKSPACE_ROOT = process.env.WORKSPACE_DIR!;
const TEMPLATE_ROOT = path.join(WORKSPACE_ROOT, "mkdocs-template");

const DOCS_ROOT = path.join(WORKSPACE_ROOT, "docs");

async function copyDir(src: string, dest: string) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

export async function syncSiteNameFromIndex(workspaceRoot: string) {
  const docsPath = path.join(workspaceRoot, "docs");
  const mkdocsPath = path.join(workspaceRoot, "mkdocs.yml");

  const indexPath = path.join(docsPath, "index.md");

  let title: string | null = null;

  try {
    const content = await fs.readFile(indexPath, "utf8");
    const lines = content.split(/\r?\n/);

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("# ")) {
        title = trimmed.replace(/^#\s+/, "").trim();
        break;
      }
    }
  } catch {
    return;
  }

  if (!title) return;

  let doc: any;
  try {
    const existing = await fs.readFile(mkdocsPath, "utf8");
    doc = YAML.parse(existing);
  } catch {
    return;
  }

  doc.site_name = title;

  await fs.writeFile(mkdocsPath, YAML.stringify(doc), "utf8");
}

async function processMarkdownFiles(dir: string) {
  return
  const entries = await fs.readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      await processMarkdownFiles(fullPath);
    }

    if (entry.isFile() && entry.name.endsWith(".md")) {
      const content = await fs.readFile(fullPath, "utf8");
      const processed = addBlockIdsToMarkdown(content);
      await fs.writeFile(fullPath, processed, "utf8");
    }
  }
}

async function ensureAdminMkDocsYaml() {
  return
  const dest = path.join(WORKSPACE_ROOT, "mkdocs.yml");
  const template = path.join(TEMPLATE_ROOT, "mkdocs.yml");

  let doc: any;

  try {
    const existing = await fs.readFile(dest, "utf8");
    doc = YAML.parse(existing);
  } catch {
    const base = await fs.readFile(template, "utf8");
    doc = YAML.parse(base);
  }

  // --- plugins ---
  doc.plugins ??= [];

  const ensurePlugin = (name: string) => {
    if (!doc.plugins.some((p: any) => p === name || p?.[name])) {
      doc.plugins.push(name);
    }
  };

  ensurePlugin("search");
  ensurePlugin("block_id");
  ensurePlugin("awesome-pages")

  // --- extra_javascript ---
  doc.extra_javascript ??= [];
  if (!doc.extra_javascript.includes("assets/blockClick.js")) {
    doc.extra_javascript.push("assets/blockClick.js");
  }

  // --- extra_css ---
  doc.extra_css ??= [];
  if (!doc.extra_css.includes("assets/block-highlight.css")) {
    doc.extra_css.push("assets/block-highlight.css");
  }

  await fs.writeFile(dest, YAML.stringify(doc), "utf8");
}


export async function initializeWorkspace() {
  console.log("Initializing admin workspace...");

  // 1️⃣ Kopioi template-juuritiedostot workspaceen
  const templateEntries = await fs.readdir(TEMPLATE_ROOT, { withFileTypes: true });

  for (const entry of templateEntries) {
    if (entry.name === "docs") continue;

    const src = path.join(TEMPLATE_ROOT, entry.name);
    const dest = path.join(WORKSPACE_ROOT, entry.name);

    if (entry.isDirectory()) {
      await copyDir(src, dest);
    } else {
      await fs.copyFile(src, dest);
    }
  }

  // 2️⃣ Kopioi assets docs-kansioon
  const templateAssets = path.join(TEMPLATE_ROOT, "docs", "assets");
  const destAssets = path.join(DOCS_ROOT, "assets");

  await copyDir(templateAssets, destAssets);

  // 3️⃣ Lisää block-id:t
  await processMarkdownFiles(DOCS_ROOT);

  // 4️⃣ Varmista mkdocs.yml
  await ensureAdminMkDocsYaml();

  await syncSiteNameFromIndex(WORKSPACE_ROOT)

  console.log("Admin workspace initialized");
}
      

async function stripHtmlCommentLinesFromMarkdown(dir: string) {
  const entries = await fs.readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      await stripHtmlCommentLinesFromMarkdown(fullPath);
      continue;
    }

    if (entry.isFile() && entry.name.endsWith(".md")) {
      const content = await fs.readFile(fullPath, "utf8");

      const cleaned = content
        .split(/\r?\n/)
        .filter(line => !line.trim().startsWith("<!--"))
        .join("\n");

      await fs.writeFile(fullPath, cleaned, "utf8");
    }
  }
}

export async function stripBlockIdsFromDocs() {
  await stripHtmlCommentLinesFromMarkdown(DOCS_ROOT);
}

export async function reAddBlockIdsToDocs() {
  await processMarkdownFiles(DOCS_ROOT);
}
