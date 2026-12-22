// backend/src/routers/chatUiRouter.ts
import { Router, Request, Response } from "express";
import axios from "axios";
import { N8N_MESSAGE_WEBHOOK } from "../utils/config.js";
import { BadRequest, NotFound } from '../errors/index.js'
import { StatusCodes } from "http-status-codes";

const WORKSPACE_ROOT = process.env.WORKSPACE_DIR;
if (!WORKSPACE_ROOT) {
  throw new Error("WORKSPACE_DIR is not set");
}

// Workspace for local development
// const WORKSPACE_ROOT = path.resolve(process.cwd(), "../");

const router = Router();

type Role = "user" | "ai" | "system" | "admin";

interface ChatMessage {
  id: string
  content: string;
  role: Role
  username: string
}

type UserThreads = Record<string, ChatMessage[]>;

const chatThreads: Record<string, UserThreads> = {};

function getUserThread(username: string, threadId: string): ChatMessage[] {
  if (!chatThreads[username]) {
    chatThreads[username] = {};
  }

  if (!chatThreads[username][threadId]) {
    chatThreads[username][threadId] = [];
  }

  return chatThreads[username][threadId];
}

function extractFilePath(content: string) {
  const match = content.match(/\[file:([^\]]+)\]/);

  if (!match) return null;

  const fileName = match[1];

  return `${WORKSPACE_ROOT}/teaching_context/${fileName}`;
}

router.post("/message", async (req: Request, res: Response) => {
    const { message, threadId, agent } = req.body;
    const username = req.session.user?.username
    const userRole = req.session.user?.role

    if (!message ) {
        return res.status(400).json({ error: "Message missing" });
    }

    if (!username || !userRole ) {
      return res.status(400).json({ error: "Invalid user" });
    }

    const thread = getUserThread(username, threadId);


    if (thread.some(m => m.id === message.id)) {
      return res.json({ status: "duplicate_ignored" });
    }

    thread.push({
      id: message.id,
      role: userRole,
      content: message.content,
      username
    });

    const filePath = extractFilePath(message.content);

    const payload = {
      content: message.content,
      role: userRole,
      threadId,
      username,
      id: message.id,
      agent,
      filePath
    };

    const response = await axios.post("http://localhost:5000/api/agent/chat", payload, {
        headers: { "Content-Type": "application/json" },
    });

    return res.json(response.data);
});


/**
 * POST: AI lähettää vastauksen
 */
router.post("/message/result", (req: Request, res: Response) => {
  const { threadId, role, username } = req.body;
  const result = req.body.Answer;

  if (!threadId || !result || !role || !username) {
    return res.status(400).json({ error: "Missing threadId, result, role or username" });
  }

  const thread = getUserThread(username, threadId);
  const last = thread.at(-1);

  if (last && last.role === role && last.content === result && role !== "system") {
    return res.json({ status: "duplicate_ignored" });
  }

  thread.push({
    id: crypto.randomUUID(),
    content: result,
    role,
    username,
  });

  res.json({ status: "ok" });
});

/**
 * GET: Frontend hakee AI:n viestit
 */
router.get("/message/results", (req, res) => {
  const username = req.session.user?.username;
  const threadId = req.query.threadId as string;
  const lastId = req.query.lastId as string | undefined;

  if (!username || !threadId) {
    return res.json([]);
  }

  const messages = chatThreads[username]?.[threadId] ?? [];

  if (!lastId) {
    return res.json(messages);
  }

  const index = messages.findIndex(m => m.id === lastId);
  if (index === -1) {
    return res.json(messages);
  }

  res.json(messages.slice(index + 1));
});


router.get("/thread/:threadId", (req: Request, res: Response) => {
  const username = req.session.user?.username;
  const { threadId } = req.params;
  if (!threadId) {
    throw new BadRequest("Invalid threadId", StatusCodes.BAD_REQUEST)
  }
  if (!username) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  res.json(chatThreads[username]?.[threadId] ?? []);
});

router.delete("/thread/:threadId", (req: Request, res: Response) => {
  const username = req.session.user?.username;
  const { threadId } = req.params;
  if (!threadId) {
    throw new BadRequest("Invalid threadId", StatusCodes.BAD_REQUEST)
  }
  if (!username) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (!chatThreads[username]) {
    return res.status(401).json({ error: "Invalid username or threadId" });
  }
  delete chatThreads[username][threadId];
  res.json({ status: "cleared" });
});


export default router;