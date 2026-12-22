//src/shared/graph.ts
import { StateGraph, END, START, StateSchema, MessagesValue } from "@langchain/langgraph";
import { MemorySaver, Annotation, MessagesZodMeta, MessagesZodState } from "@langchain/langgraph";
import { createAgent, BaseMessage, AIMessage, HumanMessage, ToolMessage } from "langchain";
import fs from "fs/promises";
import * as z from "zod/v4";
import { designerAgent, metadataWriterAgent, docsManagerAgent, deleterAgent, gitlabAgent, designerOssAgent,  deleterOssAgent, metadataWriterOssAgent, docsManagerOssAgent, mkdocsWriterOssAgent, gitlabOssAgent, finisherOssAgent, reviewAgent, destroyerAgent, userAssistantAgent, contextAgent, pedagogyMetaAgent, pedagogyDocsAgent, substanceMetaAgent, didacticsMetaAgent, substanceDocsAgent, didacticsDocsAgent } from "../agents/index.js";
import { executeToolCall } from "../services/openAiExecutor.js";
import { runGptOssChat, runGptOssFirstNewsAgent } from "../controllers/gptOssController.js";
import { parseModulesFromPlan, truncateDescription, parseModulesFromMkdocsNav, resolveModuleMarkdownPath } from '../utils/extraTools.js';
import yaml, { load } from "js-yaml";
import { APIError, BadRequest, NotFound } from "../errors/index.js";
import { StatusCodes } from "http-status-codes";
import { loadCourseMetadata, matchNewsToModules, CourseMetadata, matchNewsToModulesDetailed} from "../controllers/courseController.js";
import { Model } from "sequelize";
import { PORT, N8N_PORT } from "../utils/config.js";
import axios from "axios";
import path from "path";
import { readdirSync } from "fs";
import { loadPdf, chunkText } from "../controllers/contextController.js";

const WORKSPACE_ROOT = process.env.WORKSPACE_DIR;

// Workspace for local development
// const WORKSPACE_ROOT = path.resolve(process.cwd(), "../");

export const AgentState = new StateSchema({
  messages: MessagesValue,
  role: z.enum(["admin", "user", "ai", "system"]),
  username: z.string(),
  agent: z.string(),
  filePath: z.string().optional().nullable(),
  lastFilePath: z.string().optional().nullable(),
  processedChunks: z.number().default(0).optional().nullable(),
  scenarioCount: z.number().default(0).optional().nullable()
});

type State = typeof AgentState.State;

async function designerNode(state: State) {
  console.log("Designer node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  // console.log("Sending request to designerAgent with:", input);

//  const res = await designerAgent.invoke(state);
  const res = await designerAgent.invoke({messages: state.messages});
  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  return res;
}

async function deleterNode(state: State) {
  console.log("Deleter node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to deleterAgent with:", input);

//  const res = await designerAgent.invoke(state);
  const res = await deleterAgent.invoke({messages: state.messages})

  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("deleterAgent finished");

  // return {
  //   messages: [...state.messages, new AIMessage(output)],
  // };
  return res;
}

async function metadataWriterNode(state: State) {
  console.log("Metadata writer node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to metadataWriterAgent with:", input);

//  const res = await designerAgent.invoke(state);
  const res = await metadataWriterAgent.invoke({messages: state.messages})

  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("metadataWriterAgent finished");

  return res;
}

async function docsManagerNode(state: State) {
  console.log("Docs manager node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to docsManagerAgent with:", input);

//  const res = await designerAgent.invoke(state);
  const res = await docsManagerAgent.invoke({messages: state.messages})

  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("docsManagerAgent finished");

  return res;
}

// async function mkdocsWriterNode(state: State) {
//   console.log("Mkdocs node started");
//   const lastMsg = state.messages.at(-1);

//   const input =
//     typeof lastMsg?.content === "string"
//       ? lastMsg.content
//       : JSON.stringify(lastMsg?.content ?? "");

//   console.log("Sending request to mkdocsWriterOssAgent with:", input);

// //  const res = await designerAgent.invoke(state);
//   const res = await mkdocsWriterAgent.invoke({messages: state.messages})

//   const last = res.messages.at(-1);

//   const output =
//     typeof last?.content === "string"
//       ? last.content
//       : JSON.stringify(last?.content ?? "");

//   console.log("mkdocsWriterAgent finished");

//   // return {
//   //   messages: [...state.messages, new AIMessage(output)],
//   // };
//   return res;
// }

async function gitlabNode(state: State) {
  console.log("Gitlab node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to gitlabOssAgent with:", input);

//  const res = await designerAgent.invoke(state);
  const res = await gitlabAgent.invoke({messages: state.messages})

  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("gitlabAgent finished");

  return res;
}

async function finisherNode(state: State) {
  console.log("Finisher node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to finisherbOssAgent with:", input);

//  const res = await designerAgent.invoke(state);
  const res = await finisherOssAgent.invoke({messages: state.messages})

  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("finisherOssAgent finished");

  // return {
  //   messages: [...state.messages, new AIMessage(output)],
  // };
  return res;
}

async function reviewNode(state: State) {
  console.log("Review node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to reviewAgent with:", input);

//  const res = await designerAgent.invoke(state);
  const res = await reviewAgent.invoke({messages: state.messages})

  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("reviewAgent finished");

  return res;
}

async function destroyerNode(state: State) {
  console.log("Destroyer node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to destroyerAgent with:", input);

  const res = await destroyerAgent.invoke({messages: state.messages})

  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("destroyerAgent finished");

  return res;
}

async function saveScenario(scenario: any) {
  if (!WORKSPACE_ROOT) {
    throw new Error("Workspace root is not set");
  }

  const file = path.join(WORKSPACE_ROOT, "scenarios.jsonl");

  await fs.appendFile(
    file,
    JSON.stringify(scenario) + "\n",
    "utf-8"
  );
}

function safeParse(jsonString: string) {
  try {
    return JSON.parse(jsonString);
  } catch {
    const match = jsonString.match(/\[[\s\S]*\]/);

    if (match) {
      return JSON.parse(match[0]);
    }

    throw new Error("Invalid JSON from agent");
  }
}

async function contextNode(state: State) {
  console.log("🚀 Context node started");

  const filePath = state.filePath;

  if (typeof filePath !== "string") {
    throw new Error("Invalid or missing filePath in state");
  }

  console.log(`📄 File: ${filePath}`);

  // 1. load + chunk
  const text = await loadPdf(filePath);
  const chunks = chunkText(text, 10000);

  console.log(`✂️ Total chunks: ${chunks.length}`);

  let startIndex = Number(state.processedChunks ?? 0);
  let scenarioCount = Number(state.scenarioCount ?? 0);

  // 🔥 reset jos uusi tiedosto
  if (state.lastFilePath !== filePath) {
    console.log("🆕 New file detected → resetting progress");

    startIndex = 0;
    scenarioCount = 0;
  }

  console.log(`⏯️ Resuming from chunk: ${startIndex}`);
  console.log(`📊 Existing scenarios: ${scenarioCount}`);

  const total = chunks.length;

  // 2. loop from resume point
  for (let i = startIndex; i < total; i++) {
    const chunk = chunks[i];

    if (!chunk) {
      console.warn(`⚠️ Chunk ${i} is empty, skipping`);
      continue;
    }

    const startTime = Date.now();

    console.log(
      `\n➡️ Processing chunk ${i + 1}/${total} (${Math.round(
        (i / total) * 100
      )}%) | length=${chunk.length}`
    );

    try {
      const res = await contextAgent.invoke({
        messages: [new HumanMessage(chunk)]
      });

      const last = res.messages.at(-1);

      const output =
        typeof last?.content === "string"
          ? last.content
          : JSON.stringify(last?.content ?? "");

      // 3. skip NO
      if (output.trim().toUpperCase() === "NO") {
        console.log(`⏭️ Chunk ${i}: skipped (agent responded with NO)`);
        continue;
      }

      // 4. parse scenarios
      const parsed = safeParse(output);

      console.log(`🧠 Chunk ${i}: parsed ${parsed.length} scenarios`);

      let saved = 0;

      for (const scenario of parsed) {
        await saveScenario(scenario);
        scenarioCount++;
        saved++;
      }

      const duration = Date.now() - startTime;

      console.log(
        `✅ Chunk ${i} done | saved=${saved} | total=${scenarioCount} | ${duration}ms`
      );
    } catch (err) {
      console.error(`❌ Error processing chunk ${i}`, err);
      continue;
    }
  }

  console.log(`\n🎉 DONE`);
  console.log(`📊 Total scenarios: ${scenarioCount}`);
  console.log(`📦 Processed chunks: ${chunks.length}`);

  return {
    ...state,
    messages: [
      ...(state.messages ?? []),
      new AIMessage(`Context node finished.\n 
                    Total scenarios: ${scenarioCount}\n 
                    Processed chunks: ${chunks.length}`)
    ],
    lastFilePath: filePath,
    processedChunks: chunks.length,
    scenarioCount
  };
}

async function substanceMetaNode(state: State) {
  console.log("SubstanceMeta node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to substanceMetaAgent with:", input);

  const res = await substanceMetaAgent.invoke({messages: state.messages});
  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("substanceMetaAgent finished");

  return res;
}

async function substanceDocsNode(state: State) {
  console.log("SubstanceMeta node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to substanceDocsAgent with:", input);

  const res = await substanceDocsAgent.invoke({messages: state.messages});
  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("substanceDocsAgent finished");

  return res;
}

async function didacticsMetaNode(state: State) {
  console.log("DidacticsMeta node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to didacticsMetaAgent with:", input);

  const res = await didacticsMetaAgent.invoke({messages: state.messages});
  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("didacticsMetaAgent finished");

  return res;
}

async function didacticsDocsNode(state: State) {
  console.log("DidacticsDocs node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to didacticsDocsAgent with:", input);

  const res = await didacticsDocsAgent.invoke({messages: state.messages});
  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("didacticsDocsAgent finished");

  return res;
}

async function pedagogyMetaNode(state: State) {
  console.log("Pedagogy meta node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to pedagogyMetaAgent with:", input);

  const res = await pedagogyMetaAgent.invoke({messages: state.messages});
  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("pedagogyMetaAgent finished");

  return res;
}

async function pedagogyDocsNode(state: State) {
  console.log("Pedagogy node started");
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to pedagogyDocsAgent with:", input);

  const res = await pedagogyDocsAgent.invoke({messages: state.messages});
  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("pedagogyDocsAgent finished");

  return res;
}


async function userAssistantNode(state: State) {
  console.log("User assistant node started");
  const username = state.username;
  console.log("assistant node:", username)

  if (typeof username !== "string") {
    throw new Error("Invalid or missing userId in state");
  }

  const agent = userAssistantAgent(username);
  const lastMsg = state.messages.at(-1);

  const input =
    typeof lastMsg?.content === "string"
      ? lastMsg.content
      : JSON.stringify(lastMsg?.content ?? "");

  console.log("Sending request to userAssistantAgent with:", input);

//  const res = await designerAgent.invoke(state);
  const res = await agent.invoke({messages: state.messages})

  const last = res.messages.at(-1);

  const output =
    typeof last?.content === "string"
      ? last.content
      : JSON.stringify(last?.content ?? "");

  console.log("userAssistantAgent finished");

  return res;
}

export async function createGraphApp() {
  const workflow = new StateGraph(AgentState)
    .addNode("designer", designerNode)
    .addNode("deleter", deleterNode)
    .addNode("metadataWriter", metadataWriterNode)
    .addNode("docsManager", docsManagerNode)
    // .addNode("mkdocsWriter", mkdocsWriterNode)
    .addNode("gitlab", gitlabNode)
    //.addNode("finisher", finisherNode)
    .addNode("review", reviewNode)
    .addNode("destroyer", destroyerNode)
    .addNode("userAssistant", userAssistantNode)
    .addNode("context", contextNode)
    .addNode("didacticsMeta", didacticsMetaNode)
    .addNode("didacticsDocs", didacticsDocsNode)
    .addNode("substanceMeta", substanceMetaNode)
    .addNode("substanceDocs", substanceDocsNode)
    .addNode("pedagogyMeta", pedagogyMetaNode)
    .addNode("pedagogyDocs", pedagogyDocsNode)

  workflow.addConditionalEdges(START, (state) => {
    if (state.role === "user") {
      return "userAssistant"
    } else {
      if (state.agent === "designer") {
        return "designer";
      } else if (state.agent === "deleter") {
        return "deleter";
      } else if (state.agent === "metadata") {
        return "metadataWriter";
      } else if (state.agent === "docs") {
        return "docsManager";
      } else if (state.agent === "gitlab") {
        return "gitlab";
      } else if (state.agent === "review") {
        return "review";
      } else if (state.agent === "destroyer") {
        return "destroyer";
      } else if (state.agent === "deleter") {
        return "deleter";
      } else if (state.agent === "context") {
        return "context";
      } else if (state.agent === "didacticsMeta") {
        return "didacticsMeta";
      } else if (state.agent === "didacticsDocs") {
        return "didacticsDocs";
      } else if (state.agent === "pedagogyMeta") {
        return "pedagogyMeta";
      } else if (state.agent === "pedagogyDocs") {
        return "pedagogyDocs";
      } else if (state.agent === "substanceMeta") {
        return "substanceMeta";
      } else if (state.agent === "substanceDocs") {
        return "substanceDocs";
      }
    }
    return END
  });

  workflow.addEdge("designer", END)
  workflow.addEdge("deleter", END)
  workflow.addEdge("metadataWriter", END)
  workflow.addEdge("docsManager", END)
  // workflow.addEdge("mkdocsWriter", END)
  workflow.addEdge("gitlab", END)
  workflow.addEdge("review", END)
  workflow.addEdge("destroyer", END)
  workflow.addEdge("userAssistant", END)
  workflow.addEdge("context", END)
  workflow.addEdge("pedagogyDocs", END)
  workflow.addEdge("pedagogyMeta", END)
  workflow.addEdge("didacticsMeta", END)
  workflow.addEdge("substanceMeta", END)
  workflow.addEdge("didacticsDocs", END)
  workflow.addEdge("substanceDocs", END)

  // MEMORY SAVER (vastaa Python Redis-checkpointeria)
  const checkpointer = new MemorySaver();

  return workflow.compile({
    checkpointer,
  });
}

// export async function createGraphApp() {
//   const workflow = new StateGraph(AgentState)
//     .addNode("designer", designerNode)
//     .addNode("deleter", deleterNode)
//     .addNode("metadataWriter", metadataWriterNode)
//     .addNode("docsManager", docsManagerNode)
//     // .addNode("mkdocsWriter", mkdocsWriterNode)
//     .addNode("gitlab", gitlabNode)
//     //.addNode("finisher", finisherNode)
//     .addNode("review", reviewNode)
//     .addNode("destroyer", destroyerNode)
//     .addNode("userAssistant", userAssistantNode)

//   workflow.addConditionalEdges(START, (state) => {
//     if (state.role === "user") {
//       return "userAssistant"
//     } else {
//       return "designer";
//     }
//   });

//   workflow.addConditionalEdges("designer", (state) => {
//     if (!state.messages || state.messages.length === 0) {
//       return END; // Handle the case where no messages exist
//     }

//     const last = state.messages[state.messages.length - 1];
//     let text = "";

//     if (typeof last?.content === "string") {
//       text = last.content;
//     } else if (last?.content != null) {
//       try {
//         text = JSON.stringify(last.content);
//       } catch {
//         text = "";
//       }
//     }

//     if (text.toLocaleLowerCase().includes("invoke deleter agent")) {
//       return "deleter";
//     } else if (text.toLowerCase().includes("invoke metadata writer agent")) {
//       return "metadataWriter"
//     } else if (text.toLocaleLowerCase().includes("invoke docs manager agent")) {
//       return "docsManager";
//     // } else if (text.toLowerCase().includes("invoke mkdocs writer agent")) {
//     //   return "mkdocsWriter"
//     } else if (text.toLowerCase().includes("invoke gitlab agent")) {
//       return "gitlab"
//     } else if (text.toLowerCase().includes("invoke review agent")) {
//       return "review"
//     } else if (text.toLowerCase().includes("invoke destroyer agent")) {
//       return "destroyer"
//     }

//     return END;
//   });

//   workflow.addEdge("deleter", END)
//   workflow.addEdge("metadataWriter", END)
//   workflow.addEdge("docsManager", END)
//   // workflow.addEdge("mkdocsWriter", END)
//   workflow.addEdge("gitlab", END)
//   workflow.addEdge("review", END)
//   workflow.addEdge("destroyer", END)
//   workflow.addEdge("userAssistant", END)


//   // MEMORY SAVER (vastaa Python Redis-checkpointeria)
//   const checkpointer = new MemorySaver();

//   return workflow.compile({
//     checkpointer,
//   });
// }