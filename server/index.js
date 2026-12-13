/**
 * SERVER ENTRY POINT
 * ==================
 *
 * Starts the Mentora backend: an HTTP server (Express app from http/app.js) with a
 * WebSocket endpoint (config.server.wsPath, "/ws") where each browser connection becomes one
 * live teaching session (live/handler.js).
 *
 * Run it with `npm start` (serves the built React client) or `npm run dev:server`.
 * Configuration (models, ports, limits, logging) lives in config.js; secrets come from the
 * environment (.env locally, Secret Manager / env vars on Cloud Run).
 */
import http from 'http';
import { WebSocketServer } from 'ws';
import config from './config.js';
import { createApp } from './http/app.js';
import { handleConnection } from './live/handler.js';
import { info } from './logger.js';

const server = http.createServer(createApp());
const wss = new WebSocketServer({ server, path: config.server.wsPath, maxPayload: config.server.wsMaxPayloadBytes });
wss.on('connection', handleConnection);

server.listen(config.server.port, () => {
  info('server', `Mentora listening on :${config.server.port}`, { models: config.models, vertex: config.auth.useVertex });
});
