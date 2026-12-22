//src/services/modifyBlockWithAi.ts
import Anthropic from "@anthropic-ai/sdk";
import { ANTHROPIC_API_KEY, OPENAI_API_KEY } from "../utils/config.js";
import { BadRequest } from "../errors/index.js";
import { StatusCodes } from "http-status-codes";
import OpenAI from "openai";

if (!OPENAI_API_KEY) {
  throw new BadRequest("Invalid OpenAI API key", StatusCodes.BAD_REQUEST);
}

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || ""
});

const SYSTEM_PROMPT = `
You are an AI writing assistant that edits Markdown content.

Core principles:
- The ORIGINAL BLOCK is the source material and must always be the basis of the output
- The USER REQUEST contains instructions only, never replacement text
- You may partially edit, significantly rewrite, or fully rewrite the block if appropriate
- Even when fully rewriting, the output must be derived from the original block
- NEVER output the user request text verbatim as the block content

Behavior:
- If the request is vague, make a reasonable improvement
- If the request explicitly asks for a rewrite, perform a rewrite
- Do not invent unrelated topics

Output rules:
- Return ONLY the updated block content
- Do NOT add explanations or commentary
- Do NOT add block-id comments
- Preserve valid Markdown formatting
`;

export const modifyBlockWithAI = async (block: string, request: string) => {
  console.log("Calling OpenAI. Block size:", block.length);

  const prompt = `
ORIGINAL MARKDOWN BLOCK:
${block}

USER REQUEST (instructions only):
${request}
`;

  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    input: [
      {
        role: "system",
        content: SYSTEM_PROMPT
      },
      {
        role: "user",
        content: prompt
      }
    ],
    max_output_tokens: 2048
  });

  console.log("AI raw response:", JSON.stringify(response, null, 2));

  const outputText = response.output_text;

  return outputText?.trim() || "";
};

/*
if (!ANTHROPIC_API_KEY) {
  throw new BadRequest("Invalid Claude API key", StatusCodes.BAD_REQUEST);
}

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || ""
});

export const modifyBlockWithAI = async (block: string, request: string) => {
  console.log("Calling Claude. Block size:", block.length);

  const prompt = `
Sinulle annetaan MARKDOWN-LOHKO.
Muokkaa vain tämän lohkon sisältöä käyttäjän pyynnön mukaan.

VAATIMUKSET:
- ÄLÄ lisää mitään block-id tageja.
- ÄLÄ poista block-id tageja.
- ÄLÄ muokkaa lohkon ulkopuolista sisältöä.
- Palauta AINOASTAAN uusi sisältö tälle lohkolle.

--- LOHKO ---
${block}

--- PYYNTÖ ---
${request}
`;

  const response = await client.messages.create({
    model: "claude-3-5-haiku-20241022",   
    max_tokens: 2048,
    messages: [
      { 
        role: "user", 
        content: prompt 
      }
    ]
  });

  console.log("AI raw response:", JSON.stringify(response, null, 2));
  
  const textPart = response.content.find(c => c.type === "text");

  return textPart?.text?.trim() || "";
}
*/
