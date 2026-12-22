import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";
import { tools } from "../services/claudeTools.js";
import { executeToolCall } from "../services/claudeExecutor.js";

const router = Router();

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || ""
});

import { ContentBlock, ContentBlockParam, TextBlock, ToolUseBlock, ToolResultBlockParam } from "@anthropic-ai/sdk/resources/messages/messages";

interface MessageParam {
  role: "user" | "assistant";
  content: ContentBlockParam[];
}

function isTextBlock(block: ContentBlock): block is TextBlock {
  return block.type === "text";
}

function isToolUseBlock(block: ContentBlock): block is ToolUseBlock {
  return block.type === "tool_use";
}

router.post("/claude", async (req, res, next) => {
  try {
    const { prompt } = req.body;

    const messages: MessageParam[] = [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: prompt
          } as TextBlock
        ]
      }
    ];

    while (true) {
      console.log("Starting iteration with messages:", messages.length);

      const response = await client.messages.create({
        model: "claude-3-5-haiku-20241022",
        max_tokens: 4096,
        tools,
        messages
      });

      const sdkBlocks: ContentBlock[] = response.content;

      const blocks = sdkBlocks.filter(
        (b): b is TextBlock | ToolUseBlock => b.type === "text" || b.type === "tool_use"
      );

      if (!blocks.length) {
        console.log("Claude returned empty content, exiting loop");
        break;
      }

      const toolBlock = blocks.find(isToolUseBlock);
      if (toolBlock) {
        console.log("Claude requested tool:", toolBlock.name, "with input:", toolBlock.input);
        const result = await executeToolCall(toolBlock.name, toolBlock.input as Record<string, any>);

        messages.push({
          role: "assistant",
          content: [toolBlock]
        });

        const toolResultBlock: ToolResultBlockParam = {
          type: "tool_result",
          tool_use_id: toolBlock.id,
          content: [
            {
              type: "text",
              text: typeof result === "string" ? result : JSON.stringify(result)
            }
          ]
        };

        messages.push({
          role: "user",
          content: [toolResultBlock]
        });

        continue;
      }

      const textBlock = blocks.find(isTextBlock);

      return res.json({
        result: textBlock?.text || ""
      });
    }

    return res.json({ result: "No output from agent" });
  } catch (err) {
    next(err);
  }
});

export default router;
