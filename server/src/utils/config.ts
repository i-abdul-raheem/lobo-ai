import { config as dotenvConfig } from 'dotenv';
import path from 'path';

dotenvConfig();

export type AppConfig = {
  port: number;
  clientOrigins: string[];
  ollamaBaseUrl: string;
  ollamaModel: string;
  ollamaNumCtx: number;
  ollamaTemperature: number;
  ollamaNumThread: number | null;
  ollamaKeepAlive: string | number | null;
  imap: {
    host: string | null;
    port: number | null;
    secure: boolean;
    user: string | null;
    password: string | null;
  };
};

let cached: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (cached) return cached;

  const port = parseInt(process.env.PORT || '4000', 10);
  const clientOrigins = (process.env.CLIENT_ORIGINS || 'http://localhost:5173,http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const ollamaBaseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
  const ollamaModel = process.env.OLLAMA_MODEL || 'llama3.1';
  const ollamaNumCtx = parseInt(process.env.OLLAMA_NUM_CTX || '2048', 10);
  const ollamaTemperature = Number(process.env.OLLAMA_TEMPERATURE || '0.7');
  const ollamaNumThread = process.env.OLLAMA_NUM_THREAD ? parseInt(process.env.OLLAMA_NUM_THREAD, 10) : null;
  const ollamaKeepAlive = process.env.OLLAMA_KEEP_ALIVE ? (isNaN(Number(process.env.OLLAMA_KEEP_ALIVE)) ? process.env.OLLAMA_KEEP_ALIVE : Number(process.env.OLLAMA_KEEP_ALIVE)) : '5m';

  const imapHost = process.env.IMAP_HOST || null;
  const imapPort = process.env.IMAP_PORT ? parseInt(process.env.IMAP_PORT, 10) : null;
  const imapSecure = (process.env.IMAP_SECURE || 'true').toLowerCase() === 'true';
  const imapUser = process.env.IMAP_USER || null;
  const imapPassword = process.env.IMAP_PASSWORD || null;

  cached = {
    port,
    clientOrigins,
    ollamaBaseUrl,
    ollamaModel,
    ollamaNumCtx,
    ollamaTemperature,
    ollamaNumThread,
    ollamaKeepAlive,
    imap: {
      host: imapHost,
      port: imapPort,
      secure: imapSecure,
      user: imapUser,
      password: imapPassword,
    },
  };

  return cached;
} 