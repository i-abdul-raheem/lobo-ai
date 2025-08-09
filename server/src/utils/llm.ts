import axios from 'axios';
import { getConfig } from './config.js';

function isTransientError(err: any): boolean {
  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('timeout') ||
    msg.includes('context canceled') ||
    msg.includes('socket hang up') ||
    msg.includes('ecconnreset') ||
    msg.includes('econnrefused')
  );
}

export async function generateText(prompt: string): Promise<string> {
  const { ollamaBaseUrl, ollamaModel, ollamaNumCtx, ollamaTemperature, ollamaNumThread, ollamaKeepAlive } = getConfig();
  const url = `${ollamaBaseUrl}/api/generate`;

  async function callGenerate(timeoutMs: number) {
    const res = await axios.post(
      url,
      {
        model: ollamaModel,
        prompt,
        stream: false,
        options: {
          num_ctx: ollamaNumCtx,
          temperature: ollamaTemperature,
          num_predict: 256,
          num_thread: ollamaNumThread || undefined,
          keep_alive: ollamaKeepAlive || undefined,
        },
      },
      { timeout: timeoutMs }
    );
    return res.data?.response || '';
  }

  try {
    return await callGenerate(120_000);
  } catch (err: any) {
    if (isTransientError(err)) {
      await new Promise((r) => setTimeout(r, 1500));
      try {
        return await callGenerate(120_000);
      } catch (err2: any) {
        return `The local model is starting up or busy. Please try again in a few seconds. Details: ${err2?.message || 'unavailable'}`;
      }
    }
    return `I can't reach the local model yet. Please install/start Ollama and pull a model (e.g., llama3.1). Error: ${err?.message || 'unavailable'}`;
  }
}

export async function streamText(prompt: string, onChunk: (chunk: string) => void): Promise<string> {
  const { ollamaBaseUrl, ollamaModel, ollamaNumCtx, ollamaTemperature, ollamaNumThread, ollamaKeepAlive } = getConfig();
  const url = `${ollamaBaseUrl}/api/generate`;
  const controller = new AbortController();
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: ollamaModel,
        prompt,
        stream: true,
        options: {
          num_ctx: ollamaNumCtx,
          temperature: ollamaTemperature,
          num_predict: 256,
          num_thread: ollamaNumThread || undefined,
          keep_alive: ollamaKeepAlive || undefined,
        },
      }),
      signal: controller.signal,
    } as RequestInit);

    const reader = res.body?.getReader();
    if (!reader) return '';
    const decoder = new TextDecoder();
    let full = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const text = decoder.decode(value, { stream: true });
      // Ollama streams JSON per line
      for (const line of text.split('\n')) {
        const t = line.trim();
        if (!t) continue;
        try {
          const obj = JSON.parse(t) as { response?: string; done?: boolean };
          if (obj.response) {
            onChunk(obj.response);
            full += obj.response;
          }
        } catch {}
      }
    }
    return full;
  } finally {
    controller.abort();
  }
}

export async function listModels(): Promise<string[]> {
  const { ollamaBaseUrl } = getConfig();
  const url = `${ollamaBaseUrl}/api/tags`;
  try {
    const res = await axios.get(url, { timeout: 20_000 });
    const models = (res.data?.models || []) as Array<{ name: string }>;
    return models.map((m) => m.name);
  } catch {
    return [];
  }
} 