//backend/src/userWorkspaceController.ts
import fs from "fs/promises";
import path from "path";
import { exec } from "child_process";
import { ensureUserMkDocsPod, ensureUserMkDocsService } from "../services/k8sService.js";
import YAML from 'yaml'
import crypto from "crypto";
import MarkdownIt from "markdown-it";

const WORKSPACE_ROOT = process.env.WORKSPACE_DIR;
if (!WORKSPACE_ROOT) {
  throw new Error("WORKSPACE_DIR is not set");
}
const USERS_WORKSPACE = path.join(WORKSPACE_ROOT, "users");
const BASE_WORKSPACE = WORKSPACE_ROOT;

// Workspace for local development
// const BASE_WORKSPACE = path.resolve(process.cwd(), "../");
// const USERS_WORKSPACE =  path.resolve(process.cwd(), "../users");


const DOCS_SOURCE = path.join(BASE_WORKSPACE, "docs");
const MKDOCS_TEMPLATE = path.join(BASE_WORKSPACE, "mkdocs-template");

const readyUsers = new Set<string>();

export function isMkDocsReady(username: string) {
  return readyUsers.has(username);
}

export function markMkDocsReady(username: string) {
  readyUsers.add(username);
}

export function clearMkDocsReady(username: string) {
  readyUsers.delete(username);
}

function generateBlockId(text: string): string {
  return crypto
    .createHash("md5")
    .update(text.trim())
    .digest("hex")
    .slice(0, 10);
}

async function copyDirRaw(src: string, dest: string) {
  await fs.mkdir(dest, { recursive: true });

  const entries = await fs.readdir(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      await copyDirRaw(srcPath, destPath);
    } else if (entry.isFile()) {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

async function copyDocsContent(src: string, dest: string) {
  await fs.mkdir(dest, { recursive: true });

  const entries = await fs.readdir(src, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isDirectory() && entry.name === "assets") {
      continue;
    }

    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      await copyDocsContent(srcPath, destPath);
    } else if (entry.isFile()) {
      if (entry.name.endsWith(".md")) {
        const content = await fs.readFile(srcPath, "utf8");
        const processed = addBlockIdsToMarkdown(content);
        await fs.writeFile(destPath, processed, "utf8");
      } else {
        await fs.copyFile(srcPath, destPath);
      }
    }
  }
}

async function copyDocsIfMissing(docsPath: string) {
  const entries = await fs.readdir(docsPath).catch(() => []);

  const hasMarkdown = entries.some(e => e.endsWith(".md"));
  if (hasMarkdown) return;

  await copyDocsContent(DOCS_SOURCE, docsPath);
}


async function copyTemplateIfMissing(userPath: string) {
  const marker = path.join(userPath, "pyproject.toml");

  try {
    await fs.access(marker);
    return;
  } catch {}

  await copyDirRaw(MKDOCS_TEMPLATE, userPath);
}

async function ensureUserMkDocsYaml(userPath: string) {
  const src = path.join(BASE_WORKSPACE, "mkdocs.yml");
  const dest = path.join(userPath, "mkdocs.yml");

  let doc: any;

  try {
    // Jos käyttäjällä jo on mkdocs.yml → lue se
    const existing = await fs.readFile(dest, "utf8");
    doc = YAML.parse(existing);
  } catch {
    // Muuten kopioi pohja workspacen juuresta
    const base = await fs.readFile(src, "utf8");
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

export async function getUserWorkspace(username: string) {
  const userPath = path.join(USERS_WORKSPACE, username);
  const docsPath = path.join(userPath, "docs");

  await fs.mkdir(userPath, { recursive: true });

  // 1) Kopioi mkdocs-template (EI mkdocs.yml:tä)
  await copyTemplateIfMissing(userPath);

  // 2) Varmista mkdocs.yml (kopio + merge)
  await ensureUserMkDocsYaml(userPath);

  // 3) Varmista docs-kansio
  await fs.mkdir(docsPath, { recursive: true });

  // 4) Kopioi kurssisisältö (EI assets)
  await copyDocsIfMissing(docsPath);

  return userPath;
}

const BLOCK_TYPES = new Set([
  "heading_open",
  "paragraph_open",
  "list_item_open",
  "blockquote_open",
  "table_open",
  "fence",
  "code_block",
]);

export function addBlockIdsToMarkdown(input: string): string {
  const blockIdRegex = /^\s*<!--\s*block-id:.*-->\s*$/;

  const cleanedInput = input
    .split(/\r?\n/)
    .filter(line => !blockIdRegex.test(line))
    .join("\n");

  const md = new MarkdownIt();
  const tokens = md.parse(cleanedInput, {});

  const lines = cleanedInput.split(/\r?\n/);
  const result: string[] = [];
  const usedLineRanges = new Set<string>();

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token) continue;

    const isValidBlock =
      (token.nesting === 1 && BLOCK_TYPES.has(token.type)) ||
      token.type === "fence" ||
      token.type === "code_block";

    if (!isValidBlock || !token.map) continue;

    // ❗ Skip paragraph inside list_item
    if (
      token.type === "paragraph_open" &&
      tokens[i - 1]?.type === "list_item_open"
    ) {
      continue;
    }

    const [start, end] = token.map;
    const rangeKey = `${start}-${end}`;

    if (usedLineRanges.has(rangeKey)) continue;
    usedLineRanges.add(rangeKey);

    const blockLines = lines.slice(start, end);
    const blockText = blockLines.join("\n");

    const id = generateBlockId(blockText);

    result.push(`<!-- block-id: ${id}-open -->`);
    result.push(...blockLines);
    result.push(`<!-- block-id: ${id}-close -->`);
    result.push("");
  }

  return result.join("\n").trimEnd() + "\n";
}


// export function addBlockIdsToMarkdown(input: string): string {
//   const lines = input.split(/\r?\n/);

//   // 1) Poista vanhat block-id kommentit
//   const blockIdRegex = /^\s*<!--\s*block-id:.*-->\s*$/;
//   const cleaned = lines.filter(line => !blockIdRegex.test(line));

//   // 2) Normalisoi tyhjät rivit
//   const normalized: string[] = [];
//   let lastWasEmpty = false;

//   for (const line of cleaned) {
//     if (line.trim() === "") {
//       if (!lastWasEmpty) {
//         normalized.push("");
//       }
//       lastWasEmpty = true;
//     } else {
//       normalized.push(line);
//       lastWasEmpty = false;
//     }
//   }

//   // 3) Luo lohkot
//   const result: string[] = [];
//   let blockLines: string[] = [];

//   const flushBlock = () => {
//     if (blockLines.length === 0) return;

//     const blockText = blockLines.join("\n");
//     const id = generateBlockId(blockText);

//     result.push(`<!-- block-id: ${id}-open -->`);
//     result.push(...blockLines);
//     result.push(`<!-- block-id: ${id}-close -->`);
//     result.push(""); // yksi tyhjä rivi lohkojen väliin

//     blockLines = [];
//   };

//   for (const line of normalized) {
//     // Otsikko
//     if (line.trim().startsWith("#")) {
//       flushBlock();
//       blockLines.push(line);
//       flushBlock();
//     }
//     // Tyhjä rivi katkaisee lohkon
//     else if (line.trim() === "") {
//       flushBlock();
//       result.push("");
//     }
//     // Normaali tekstirivi
//     else {
//       blockLines.push(line);
//     }
//   }

//   flushBlock();

//   return result.join("\n").trimEnd() + "\n";
// }

export async function resetUserWorkspace(username: string) {
  const userPath = path.join(USERS_WORKSPACE, username);
  const docsPath = path.join(userPath, "docs");

  // 1️⃣ Poista koko docs
  await fs.rm(docsPath, { recursive: true, force: true });

  // 2️⃣ Luo docs uudelleen
  await fs.mkdir(docsPath, { recursive: true });

  // 3️⃣ Kopioi markdown-sisältö (EI assets)
  await copyDocsContent(DOCS_SOURCE, docsPath);

  // 4️⃣ Kopioi oikea assets mkdocs-template:stä
  const templateAssets = path.join(MKDOCS_TEMPLATE, "docs", "assets");
  const userAssets = path.join(docsPath, "assets");

  await copyDirRaw(templateAssets, userAssets);

  clearMkDocsReady(username);
}


export async function ensureUserMkDocs(username: string) {
  await getUserWorkspace(username);
  await ensureUserMkDocsPod(username);
  await ensureUserMkDocsService(username);
}

export async function waitForMkDocs(username: string) {
  const url = `http://mkdocs-user-${username}:8000`;
  const start = Date.now();

  while (Date.now() - start < 120_000) {
    try {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 2000);

      const res = await fetch(url, { signal: controller.signal });
      if (res.ok) return true;
    } catch {}

    await new Promise(r => setTimeout(r, 500));
  }

  return false;
}


// export async function waitForMkDocs(username: string) {
//   const url = `http://mkdocs-user-${username}:8000`;
//   const start = Date.now();

//   while (Date.now() - start < 20000) {
//     try {
//       const res = await fetch(url);
//       if (res.ok) return;
//     } catch {}
//     await new Promise(r => setTimeout(r, 500));
//   }

//   throw new Error("MkDocs not ready");
// }


//Local

// const userPorts = new Map<string, number>();
// let nextPort = 7000;

// export function getUserPort(username: string) {
//   if (!userPorts.has(username)) {
//     userPorts.set(username, nextPort++);
//   }
//   return userPorts.get(username)!;
// }

// export async function waitForMkDocs(port: number, timeoutMs = 15000) {
//   const start = Date.now();

//   while (Date.now() - start < timeoutMs) {
//     try {
//       const res = await fetch(`http://127.0.0.1:${port}`, {
//         signal: AbortSignal.timeout(1000),
//       });

//       if (res.ok) return true;
//     } catch {
//       // ei vielä pystyssä
//     }

//     await new Promise(r => setTimeout(r, 500));
//   }

//   throw new Error("MkDocs did not start in time");
// }

//Local

// Käynnistää käyttäjäkohtaisen MkDocs-dev-serverin
// const running = new Set<string>();

// export async function startUserMkDocsServer(username: string, port: number) {
//   if (running.has(username)) {
//     return port;
//   }

//   const workspace = await getUserWorkspace(username);

//   exec(
//     `mkdocs serve -a 127.0.0.1:${port} -f ${workspace}/mkdocs.yml --livereload`,
//     (err) => {
//       if (err) console.error("MkDocs start error:", err);
//     }
//   );

//   running.add(username);
//   return port;
// }


//Previous
// export async function getUserWorkspace(username: string) {
//   const userPath = path.join(USERS_WORKSPACE, username);
//   const docsPath = path.join(userPath, "docs");
//   const userMkDocs = path.join(userPath, "mkdocs.yml");

//   await fs.mkdir(userPath, { recursive: true });

//   // mkdocs.yml (kopioidaan vain jos puuttuu)
//   try {
//     await fs.access(userMkDocs);
//   } catch {
//     const baseMkDocs = await fs.readFile(
//       path.join(BASE_WORKSPACE, "mkdocs.yml"),
//       "utf8"
//     );

//     const doc = YAML.parse(baseMkDocs);
//     // doc.docs_dir = "docs";

//     await fs.writeFile(userMkDocs, YAML.stringify(doc), "utf8");
//   }

//   await fs.mkdir(docsPath, { recursive: true });

//   const entries = await fs.readdir(docsPath).catch(() => []);
//   if (entries.length === 0) {
//     await copyDir(
//       path.join(BASE_WORKSPACE, "docs"),
//       docsPath
//     );
//   }

//   return userPath;
// }
