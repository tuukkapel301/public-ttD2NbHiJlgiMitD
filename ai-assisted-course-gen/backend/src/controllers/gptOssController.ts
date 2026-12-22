import axios from "axios";
import { VLE_API_KEY } from "../utils/config.js";
import { executeToolCall } from "../services/openAiExecutor.js";

const sysPrompt = `
You are an AI assistant that creates long-form course materials and uses GitLab automation tools.

## TOOL CALL RULES
- Output **only JSON tool call objects** (one or an array).
- No text outside JSON.
- Each object has: "tool": string, "params": object.

## WRITING RULES
- When writing course material, expand course outlines into **full, textbook-style prose**.
- No bullet lists unless unavoidable.
- Do not repeat the outline.
- Write paragraphs with examples and explanations.
- All written content goes in params.content.

## EXAMPLES
{ "tool": "create_branch", "params": { "branch": "branch-name/example" } }
{ "tool": "write_file", "params": { "path": "...", "content": "...", "branch": "..." } }
{ "tool": "create_merge_request", "params": { "sourceBranch": "...", "targetBranch": "main", "title": "..." } }
`;

function isBranchResult(result: any): result is { success: boolean; created: boolean } {
  return result && typeof result.created === "boolean";
}

function isErrorArray(result: any): result is { error: string[] } {
  return result && Array.isArray(result.error);
}

export const runGptOssChat = async (prompt: string) => {
  const messages: { role: string; content: string }[] = [
    { role: "system", content: sysPrompt },
    { role: "user", content: prompt }
  ];

  const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  while (true) {
    // 1. Kutsu GPT-OSS
    const response = await axios.post(
      "https://ai.vle.fi/api/chat/completions",
      {
        model: "gpt-oss:120b",
        max_tokens: 3072,
        messages
      },
      {
        headers: { Authorization: `Bearer ${VLE_API_KEY}` }
      }
    );

    const reply: string = response.data.choices?.[0]?.message?.content;
    if (!reply) throw new Error("GPT-OSS returned empty response");

    // 2. Yritä parse-ata JSON (tool call)
    let parsedTools: any[] = [];
    try {
      parsedTools = JSON.parse(reply);
      if (!Array.isArray(parsedTools)) parsedTools = [parsedTools];
      console.log("=== Parsed tool calls ===");
      console.log(parsedTools);
    } catch (_) {
      // Ei JSONia → normaali vastaus
      return { type: "response", content: reply };
    }

    // 3. Jos tool kutsuja, suorita ne yksi kerrallaan
    let anyToolExecuted = false;
    for (const toolCall of parsedTools) {
      if (!toolCall.tool || !toolCall.params) continue;

      anyToolExecuted = true;
      console.log("=== Processing tool call ===", toolCall);

      // Jos branch-luonti, odota että branch on valmis
      if (toolCall.tool === "create_branch") {
        const result = await executeToolCall(toolCall.tool, toolCall.params);
        console.log("=== Tool executed:", toolCall.tool, "===", result);

        // Odotetaan vain jos branch todella luotiin
        if (isBranchResult(result) && result.created) {
          await wait(1500); // 1,5s
        }

        messages.push({ role: "assistant", content: JSON.stringify(toolCall) });
        messages.push({ role: "tool", content: JSON.stringify(result) });
        continue;
      }

      if (toolCall.tool === "create_merge_request") {
        let mrResult = await executeToolCall(toolCall.tool, toolCall.params);

        if ("error" in mrResult && Array.isArray(mrResult.error) && mrResult.error[0]?.includes("already exists")) {
          console.log("MR already exists, marking as success");
          mrResult = { success: true } as any;
        }

        console.log("=== Tool executed:", toolCall.tool, "===", mrResult);

        messages.push({ role: "assistant", content: JSON.stringify(toolCall) });
        messages.push({ role: "tool", content: JSON.stringify(mrResult) });
        continue;
      }

      // Muut toolit (write_file yms.)
      const result = await executeToolCall(toolCall.tool, toolCall.params);
      console.log("=== Tool executed:", toolCall.tool, "===", result);

      messages.push({ role: "assistant", content: JSON.stringify(toolCall) });
      messages.push({ role: "tool", content: JSON.stringify(result) });
    }

    if (!anyToolExecuted) {
      return { type: "response", content: reply };
    }
    console.log("=== Tool(s) executed, continuing loop ===");
    return { type: "tool", content: reply };
  }
};


const sysPromptFirstNewsAgent = `
You are an educational relevance classifier.

Your task is to decide whether a news item is pedagogically relevant
to the given course modules.

You must NOT propose content changes.
You must NOT rewrite or summarize course material.
You only classify relevance and justify briefly.

Be conservative: most news items are NOT relevant.

You MUST return json as follows:
{
  "relevance": "none | low | medium | high",
  "reason": "1–2 sentence justification",
  "suggested_action": "ignore | note | reference | example | deeper_review"
}

`;

export const runGptOssFirstNewsAgent = async (prompt: string) => {
  const messages: { role: string; content: string }[] = [
    { role: "system", content: sysPromptFirstNewsAgent },
    { role: "user", content: prompt }
  ];

  const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  while (true) {
    // 1. Kutsu GPT-OSS
    const response = await axios.post(
      "https://ai.vle.fi/api/chat/completions",
      {
        model: "gpt-oss:120b",
        max_tokens: 3072,
        messages
      },
      {
        headers: { Authorization: `Bearer ${VLE_API_KEY}` }
      }
    );

    const reply: string = response.data.choices?.[0]?.message?.content;
    if (!reply) throw new Error("GPT-OSS returned empty response");

    // 2. Yritä parse-ata JSON (tool call)
    let parsedTools: any[] = [];
    try {
      parsedTools = JSON.parse(reply);
      if (!Array.isArray(parsedTools)) parsedTools = [parsedTools];
      console.log("=== Parsed tool calls ===");
      console.log(parsedTools);
    } catch (_) {
      // Ei JSONia → normaali vastaus
      return { type: "response", content: reply };
    }

    // 3. Jos tool kutsuja, suorita ne yksi kerrallaan
    let anyToolExecuted = false;
    for (const toolCall of parsedTools) {
      if (!toolCall.tool || !toolCall.params) continue;

      anyToolExecuted = true;
      console.log("=== Processing tool call ===", toolCall);

      // Jos branch-luonti, odota että branch on valmis
      if (toolCall.tool === "create_branch") {
        const result = await executeToolCall(toolCall.tool, toolCall.params);
        console.log("=== Tool executed:", toolCall.tool, "===", result);

        // Odotetaan vain jos branch todella luotiin
        if (isBranchResult(result) && result.created) {
          await wait(1500); // 1,5s
        }

        messages.push({ role: "assistant", content: JSON.stringify(toolCall) });
        messages.push({ role: "tool", content: JSON.stringify(result) });
        continue;
      }

      if (toolCall.tool === "create_merge_request") {
        let mrResult = await executeToolCall(toolCall.tool, toolCall.params);

        if ("error" in mrResult && Array.isArray(mrResult.error) && mrResult.error[0]?.includes("already exists")) {
          console.log("MR already exists, marking as success");
          mrResult = { success: true } as any;
        }

        console.log("=== Tool executed:", toolCall.tool, "===", mrResult);

        messages.push({ role: "assistant", content: JSON.stringify(toolCall) });
        messages.push({ role: "tool", content: JSON.stringify(mrResult) });
        continue;
      }

      // Muut toolit (write_file yms.)
      const result = await executeToolCall(toolCall.tool, toolCall.params);
      console.log("=== Tool executed:", toolCall.tool, "===", result);

      messages.push({ role: "assistant", content: JSON.stringify(toolCall) });
      messages.push({ role: "tool", content: JSON.stringify(result) });
    }

    if (!anyToolExecuted) {
      return { type: "response", content: reply };
    }
    console.log("=== Tool(s) executed, continuing loop ===");
    return { type: "tool", content: reply };
  }
};
