import Anthropic from "@anthropic-ai/sdk";
import { ANTHROPIC_API_KEY } from "../utils/config.js";
import { APIError } from "../errors/index.js";
import { StatusCodes } from "http-status-codes";

const client = new Anthropic({
  apiKey: ANTHROPIC_API_KEY || ""
});

export const simpleClaudePrompt = async (prompt: string) => {
    const msg = await client.messages.create({
    model: "claude-3-5-haiku-20241022",
    max_tokens: 500,
    messages: [
        {
        role: "user" as const,
        content: prompt
        }
    ]
    });

    if (!msg.content || msg.content.length === 0 || !msg.content[0]) {
        throw new APIError("Claude returned empty or invalid content", StatusCodes.INTERNAL_SERVER_ERROR);
    }

    const firstBlock = msg.content[0];

    if (firstBlock.type !== "text" || !firstBlock.text) {
        throw new APIError("Claude returned non-text content or empty text", StatusCodes.INTERNAL_SERVER_ERROR);
    }

    return firstBlock.text;

}
