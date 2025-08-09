import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { getConfig } from './utils/config.js';
import { initDatabase } from './utils/db.js';
import { initScheduler } from './utils/scheduler.js';
import assistantRouter from './routes/assistant.js';
import emailRouter from './routes/email.js';
import tasksRouter from './routes/tasks.js';

const app = express();
const server = http.createServer(app);

const config = getConfig();

const io = new SocketIOServer(server, {
  cors: {
    origin: config.clientOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  },
});

app.use(cors({ origin: config.clientOrigins }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_: Request, res: Response) => {
  res.json({ ok: true, service: 'assistant-server' });
});

app.use('/api/assistant', assistantRouter(io));
app.use('/api/email', emailRouter);
app.use('/api/tasks', tasksRouter(io));

async function start() {
  await initDatabase();
  initScheduler(io);
  server.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`Server listening on http://localhost:${config.port}`);
  });
}

start().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start server', err);
  process.exit(1);
}); 