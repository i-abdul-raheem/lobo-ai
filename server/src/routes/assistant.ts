import express from 'express';
import { z } from 'zod';
import { Server as SocketIOServer } from 'socket.io';
import { generateText, listModels, streamText } from '../utils/llm.js';

const chatBodySchema = z.object({
  prompt: z.string().optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['system', 'user', 'assistant']).default('user'),
        content: z.string(),
      })
    )
    .optional(),
});

export default function assistantRouter(io: SocketIOServer) {
  const router = express.Router();

  router.get('/models', async (_req, res) => {
    try {
      const models = await listModels();
      res.json({ models });
    } catch (err) {
      res.status(500).json({ error: 'Failed to list models' });
    }
  });

  router.post('/chat', async (req, res) => {
    const parse = chatBodySchema.safeParse(req.body);
    if (!parse.success) {
      return res.status(400).json({ error: 'Invalid body', details: parse.error.flatten() });
    }

    const { prompt, messages } = parse.data;
    let finalPrompt = prompt || '';
    if (!finalPrompt && messages && messages.length > 0) {
      const userParts = messages.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join('\n');
      finalPrompt = `You are a helpful personal assistant and your name is lobo. Answer clearly and concisely.\n${userParts}`;
    }

    if (!finalPrompt) {
      return res.status(400).json({ error: 'Missing prompt or messages' });
    }

    try {
      let full = '';
      await streamText(finalPrompt, (chunk) => {
        full += chunk;
        io.emit('assistant:message', { text: chunk, append: true });
      });
      // Send a final message to ensure UI has full text as well
      io.emit('assistant:message', { text: full, done: true });
      res.json({ text: full });
    } catch (err) {
      // fallback non-streaming
      try {
        const text = await generateText(finalPrompt);
        io.emit('assistant:message', { text });
        res.json({ text });
      } catch {
        res.status(500).json({ error: 'Failed to generate response' });
      }
    }
  });

  return router;
} 