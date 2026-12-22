//src/routes/aiChatRouter.ts
import express from "express";
import { createGraphApp } from "../shared/graph.js";
import { BadRequest } from "../errors/index.js"
import { StatusCodes } from "http-status-codes";
import axios from 'axios'

const router = express.Router();
let graphApp: any;

(async () => {
  graphApp = await createGraphApp();
})();

router.post("/chat", async (req, res) => {
  console.log(">>> /chat called");
  const { guildId, channelId, threadId, role, username, agent, filePath } = req.body;
  const question = req.body.content

  if (!threadId) {
    throw new BadRequest("Invalid threadId", StatusCodes.BAD_REQUEST)
  }
  
  try {
    graphApp.invoke(
      { 
        messages: [{ role: "user", content: question }],
        username,
        role,
        agent,
        filePath
      },
      { configurable: { thread_id: threadId } }
    )
    .then(async (result: any) => {
        const last = result?.messages?.at(-1);

        const answer =
          last?.kwargs?.content ||
          last?.content ||
          "[No response]";

        await axios.post("http://localhost:5000/api/agent/chat/result", {
          threadId,
          guildId,
          channelId,
          // result,
          answer,
          success: true,
          username
        })
      })
    .catch(async (err: any) => {
      console.error("Invoke failed:", err);

        await axios.post("http://localhost:5000/api/agent/chat/result", {
          threadId,
          guildId,
          channelId,
          success: false,
          error: err?.message || "Agent invocation failed",
          username
        });
      });

    return res.json({
      role: "system",
      threadId,
      guildId,
      channelId,
      Answer: "Message received, agent is running...",
      username
    });

  } catch (err: any) {
    return res.json({
      role: "system",
      threadId,
      guildId,
      channelId,
      Answer: "Invoking agent failed",
      username
    });
  }
});

router.post("/chat/result", async (req, res) => {
  const { answer /*result*/, guildId, channelId, success, error, threadId, username } = req.body;

  // let answer: string;
  let finalAnswer;
  let role: string;

  if (success === false) {
    // answer = `Agent failed to run:\n${error}`;
    finalAnswer = `Agent failed to run:\n${error}`;
    role = "system"

  } else {

    // const last = result?.messages?.at(-1);
    // const lastContent =
    //   last?.kwargs?.content ||
    //   last?.content ||
    //   (typeof last === "string" ? last : null);

    // answer =
    //   typeof lastContent === "string" && lastContent.trim() !== ""
    //     ? lastContent
    //     : "[AI completed actions but did not produce a final message]";
    
    // role = answer === "[AI completed actions but did not produce a final message]"
    //     ? "system" : "ai"

    finalAnswer =
      typeof answer === "string" && answer.trim() !== ""
        ? answer
        : "[AI completed actions but did not produce a final message]";
    
    role =
      finalAnswer === "[AI completed actions but did not produce a final message]"
        ? "system"
        : "ai";



  }

    await axios.post("http://localhost:5000/api/chat-ui/message/result", {
    role,
    threadId,
    guildId,
    channelId,
    // Answer: answer,
    Answer: finalAnswer,
    source: "agent-final",
    username
  });

  return res.json({ status: "delivered" });
});


export default router;


