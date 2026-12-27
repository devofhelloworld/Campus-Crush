import http from 'http';
import { env } from './config/env';
import { prisma } from './lib/prisma';
import { createApp } from './app';
import { createChatHub } from './ws';

const chatHub = createChatHub(prisma);
const app = createApp({ db: prisma, chatHub });
const server = http.createServer(app);
chatHub.attach(server);

server.listen(env.port, () => {
  console.log(`Campus Crush API + WS listening on http://localhost:${env.port}`);
});

async function shutdown() {
  chatHub.close();
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
