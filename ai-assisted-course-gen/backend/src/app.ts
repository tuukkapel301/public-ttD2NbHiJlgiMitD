//src/app.ts
import "dotenv/config";
import express from "express";
import { agentRouter, blockEditRouter, gitlabWebhookRouter, openAiRouter, gptOssrouter, aiChatRouter, n8nRouter, previewDocsRouter, previewFilesRouter, chatUiRouter, previewWithChatRouter, userDocsPreviewRouter, heartbeatRouter } from "./routes/index.js";
import errorHandlerMiddleWare from "./middleware/errorHandler.js";
import cors from 'cors';
import path from "path";
import { adminAuth } from "./middleware/authUser.js";
import { mapBasicAuth } from "./middleware/mapBasicAuth.js";
import session from "express-session";
import authRouter from './routes/authRouter.js'
import fs from 'fs'
import { getIdleUsers, clearUser } from "./services/userHeartbeatService.js";
import { deleteUserMkDocs } from "./services/k8sService.js";

const app = express();

app.use(cors())

app.use(
  session({
    secret: process.env.SESSION_SECRET!,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
    },
  })
);

setInterval(async () => {
  const idleUsers = getIdleUsers();

  for (const username of idleUsers) {
    console.log(`User ${username} idle → deleting MkDocs pod`);
    await deleteUserMkDocs(username);
    clearUser(username);
  }
}, 30_000);


app.use(express.json());

app.use("/api/auth", authRouter);

app.use("/api/agent", agentRouter, openAiRouter, gptOssrouter, aiChatRouter);
app.use("/api/edit", blockEditRouter);
app.use("/api/webhook", gitlabWebhookRouter);
app.use("/api/n8n", n8nRouter)

app.use("/api/user/docs/preview", userDocsPreviewRouter)
app.use("/api/files/preview", previewFilesRouter)
app.use("/api/docs/preview", previewDocsRouter)
app.use("/api/preview-with-chat", previewWithChatRouter)

app.use("/api/chat-ui", chatUiRouter)

app.use("/api/user/docs/heartbeat", heartbeatRouter);
//app.use("/chat", express.static("src/public/chat"));

// --------
// app.use(express.static("../frontend/dist"));

// app.get(/.*/, (_, res) => {
//   res.sendFile(
//     path.resolve("../frontend/dist/index.html")
//   );
// });
// ---------

app.use(errorHandlerMiddleWare);

export default app;


