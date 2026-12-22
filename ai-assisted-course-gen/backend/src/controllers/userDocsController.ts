// src/controllers/userDocsControllers.ts
import { userDocsService } from "../services/userDocsService.js";
import { APIError } from '../errors/index.js'
import { Request, Response } from "express";

export const writeUserDocsFile = async (req: Request, res: Response) => {
  const username = req.session?.user?.username;

  if (!username) {
    throw new APIError("Not authenticated", 401);
  }

  const { filename, content } = req.body;

  const docs = userDocsService({ username });

  const result = await docs.writeFile(filename, content);

  res.status(201).json({ success: true, ...result });
};

export const readUserDocsFile = async (req: Request, res: Response) => {
  const username = req.session?.user?.username;
  const filePath = req.query.path;

  if (!username || typeof filePath !== "string") {
    throw new APIError("Invalid request", 400);
  }

  const docs = userDocsService({ username });

  const result = await docs.readFile(filePath);

  res.json({ success: true, ...result });
};
