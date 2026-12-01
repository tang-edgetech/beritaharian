/*
  Start file for cPanel's "Setup Node.js App" (Phusion Passenger).
  Build first from the repo root (npm ci && npm run build:admin), then point the Node app at this folder
  with "server.js" as the application startup file. Passenger sets PORT.
*/
/* eslint-disable @typescript-eslint/no-require-imports */
const { createServer } = require("node:http");
const next = require("next");

const port = Number.parseInt(process.env.PORT ?? "3000", 10);
const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((request, response) => handle(request, response)).listen(port, () => {
    console.log(`Ready on port ${port}`);
  });
});
