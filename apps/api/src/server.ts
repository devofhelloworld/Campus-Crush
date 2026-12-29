import http from 'http';
import { env } from './config/env';
import { prisma } from './lib/prisma';
import { createApp } from './app';
import { createChatHub } from './ws';
import { purgeExpiredMessages } from './lib/message-privacy';

const chatHub = createChatHub(prisma);
const app = createApp({ db: prisma, chatHub });
const server = http.createServer(app);
chatHub.attach(server);

const purge = () => void purgeExpiredMessages(prisma).catch(() => console.error('Message expiry cleanup failed.'));
const cleanupTimer = setInterval(purge, 60_000);
cleanupTimer.unref();

server.listen(env.port, () => {
  purge();
  console.log(`Mutual API + WS listening on http://localhost:${env.port}`);
});

async function shutdown() {
  clearInterval(cleanupTimer);
  chatHub.close();
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
