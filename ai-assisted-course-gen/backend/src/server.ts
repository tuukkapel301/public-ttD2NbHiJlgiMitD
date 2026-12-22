//src/server.ts
import { PORT } from "./utils/config.js";
import app from './app.js';
import http from 'http';
import { initializeWorkspace } from "./controllers/workspaceController.js";

const server = http.createServer(app);

async function start() {
  await initializeWorkspace()
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`)
})
}

start();