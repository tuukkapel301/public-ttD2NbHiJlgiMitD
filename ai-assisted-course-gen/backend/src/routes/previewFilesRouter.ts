import express from "express";
import fs from "fs";
import path from "path";
import MarkdownIt from "markdown-it";
import { Request, Response } from "express";
import { APIError, BadRequest, NotFound } from '../errors/index.js'
import { StatusCodes } from "http-status-codes";
import { Router } from 'express'
import basicAuth from 'express-basic-auth'
import { getDocsStructure } from "../controllers/localFileControllers.js";
import { adminAuth } from "../middleware/authUser.js";
import { mapBasicAuth } from "../middleware/mapBasicAuth.js";
import { whoAmI } from "../controllers/whoAmI.js";

const router = Router()

const WORKSPACE_ROOT = process.env.WORKSPACE_DIR;
if (!WORKSPACE_ROOT) {
  throw new Error("WORKSPACE_DIR is not set");
}

// Workspace for local development
// const WORKSPACE_ROOT = path.resolve(process.cwd(), "../");

const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true
});

const mdRaw = new MarkdownIt();

router.use(
  adminAuth,
  mapBasicAuth("admin")
);

router.get(/^\/docs-structure(?:\/(.*))?$/, getDocsStructure);

router.get("/:filename", (req: Request, res: Response) => {
  const { filename } = req.params;

  if (!filename) {
    throw new BadRequest("Invalid filename", StatusCodes.BAD_REQUEST)
  }

  if (filename.includes("/") || filename.includes("\\")) {
    throw new BadRequest("Subdirectories not allowed", StatusCodes.BAD_REQUEST);
  }

  if (filename === "all") {
    const files = fs
      .readdirSync(WORKSPACE_ROOT)
      .filter((file) => {
        const ext = path.extname(file).toLowerCase();
        return ext === ".md" || ext === ".yml" || ext === ".yaml" || ext === ".json" || ext === ".jsonl";
      });

    return res.send(files);
  }

  const resolved = path.resolve(WORKSPACE_ROOT, filename);

  if (!resolved.startsWith(WORKSPACE_ROOT)) {
    throw new APIError("Reviewing files from this path not allowed", StatusCodes.FORBIDDEN)
  }

  if (!fs.existsSync(resolved)) {
    throw new NotFound("File not found from workspace", StatusCodes.NOT_FOUND)
  }

  const ext = path.extname(filename).toLowerCase();

  if (
    ext !== ".md" &&
    ext !== ".yml" &&
    ext !== ".yaml" &&
    ext !== ".json" &&
    ext !== ".jsonl"
  ) {
    throw new BadRequest(
      "Only .md, .yml or .yaml files are allowed",
      StatusCodes.BAD_REQUEST
    );
  }

  const content = fs.readFileSync(resolved, "utf8");

  // Markdown
  if (ext === ".md") {
    if (filename.includes("template")) {
        const html = mdRaw.render(content);
        return res.send(
        `
        <html>
            <body>
            <a href="/api/preview/docs">⬅ Takaisin</a>
            ${html}
            </body>
        </html>
        `
        );
    }
    const html = md.render(content);
    return res.send(
    `
      <html>
        <body>
          <a href="/api/preview/docs">⬅ Takaisin</a>
          ${html}
        </body>
      </html>
    `
    );
  }

  // YAML (näytetään lähdekoodina)
  if (ext === ".yml" || ext === ".yaml") {
    const escaped = content
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    return res.send(`
      <html>
        <head>
          <style>
            body { font-family: monospace; }
            pre {
              background: #1e1e1e;
              color: #d4d4d4;
              padding: 1rem;
              overflow-x: auto;
            }
          </style>
        </head>
        <body>
          <a href="/api/preview/docs">⬅ Takaisin</a>
          <h2>${filename}</h2>
          <pre><code>${escaped}</code></pre>
        </body>
      </html>
    `);
  }

  // JSON
  if (ext === ".json") {
    let formatted = content;

    try {
      const parsed = JSON.parse(content);
      formatted = JSON.stringify(parsed, null, 2);
    } catch (err) {
      // jos parsing failaa, näytetään raw
    }

    const escaped = formatted
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    return res.send(`
      <html>
        <head>
          <style>
            body { font-family: monospace; }
            pre {
              background: #1e1e1e;
              color: #d4d4d4;
              padding: 1rem;
              overflow-x: auto;
            }
          </style>
        </head>
        <body>
          <a href="/api/preview/docs">⬅ Takaisin</a>
          <h2>${filename}</h2>
          <pre><code>${escaped}</code></pre>
        </body>
      </html>
    `);
  }

  // JSONL
  if (ext === ".jsonl") {
    const lines = content.split("\n").filter(Boolean);

    const formattedLines = lines.map((line, i) => {
      try {
        const parsed = JSON.parse(line);
        return JSON.stringify(parsed, null, 2);
      } catch {
        return line; // fallback jos invalid JSON
      }
    });

    const escaped = formattedLines.join("\n\n")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    return res.send(`
      <html>
        <head>
          <style>
            body { font-family: monospace; }
            pre {
              background: #1e1e1e;
              color: #d4d4d4;
              padding: 1rem;
              overflow-x: auto;
            }
          </style>
        </head>
        <body>
          <a href="/api/preview/docs">⬅ Takaisin</a>
          <h2>${filename} (JSONL)</h2>
          <pre><code>${escaped}</code></pre>
        </body>
      </html>
    `);
  }

  throw new BadRequest("Unsupported file type", StatusCodes.BAD_REQUEST)
});

export default router