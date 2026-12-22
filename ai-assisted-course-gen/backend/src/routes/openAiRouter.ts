import { Router } from "express";
import OpenAI from "openai";
import { tools } from "../services/openAiTools.js";
import { executeToolCall } from "../services/openAiExecutor.js";
import { APIError } from "../errors/index.js";
import { StatusCodes } from "http-status-codes";
import { OPENAI_API_KEY } from "../utils/config.js";

const router = Router();

const client = new OpenAI({
  apiKey: OPENAI_API_KEY || ""
});

router.post("/openai", async (req, res, next) => {
    const { prompt } = req.body;

    const messages: any[] = [
      {
        role: "user",
        content: prompt
      }
    ];

    while (true) {
      console.log("Iteration with messages:", messages.length);

      const response = await client.chat.completions.create({
        model: "gpt-4.1-mini",
        messages,
        tools,
        max_tokens: 4096
      });

      const choice = response.choices[0];

      if (!choice || !choice.message) {
        throw new APIError("OpenAI returned empty choice", StatusCodes.INTERNAL_SERVER_ERROR)
      }

      const top = choice.message;

      if (!top) {
        throw new APIError(
          "OpenAI returned empty message",
          StatusCodes.INTERNAL_SERVER_ERROR
        );
      }

        if (top.tool_calls && top.tool_calls.length > 0) {
            const call = top.tool_calls[0] as any;

            if (!call) {
                throw new APIError("Empty tool call received", StatusCodes.INTERNAL_SERVER_ERROR);
            }

            const toolName = call.function.name;
            const rawArgs = call.function.arguments;

            console.log("OpenAI requested tool:", toolName, "with args:", rawArgs);

            const args = JSON.parse(rawArgs || "{}");
            const result = await executeToolCall(toolName, args);

            messages.push({
                role: "assistant",
                tool_calls: [call]
            });

            messages.push({
                role: "tool",
                tool_call_id: call.id,
                content: JSON.stringify(result)
            });

            continue;
      }

      const text = top.content || "";

      return res.json({ result: text });
    }
});

export default router;
