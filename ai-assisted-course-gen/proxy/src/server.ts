import { PORT } from "./utils/config.js";
import app from './app.js';
import http from 'http';

const server = http.createServer(app);

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
