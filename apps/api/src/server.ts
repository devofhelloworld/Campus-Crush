import http from 'http';
import { WebSocketServer } from 'ws';
import { env } from './config/env';
import { prisma } from './lib/prisma';
import { createApp } from './app';

const app = createApp({ db: prisma });
const server = http.createServer(app);

// WebSocket endpoint scaffolded cleanly for M3 (friend chat) & M4 (anonymous chat).
const wss = new WebSocketServer({ server, path: '/ws' });
wss.on('connection', (socket) => {
  socket.close(1008, 'Real-time chat launches in M3.');
});

server.listen(env.port, () => {
  console.log(`Campus Crush API listening on http://localhost:${env.port}`);
});

async function shutdown() {
  wss.close();
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
