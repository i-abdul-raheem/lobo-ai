import express from 'express';
import { z } from 'zod';
import { Server as SocketIOServer } from 'socket.io';
import { db } from '../utils/db.js';
import type { Alarm } from '../utils/db.js';
import { scheduleAlarm, cancelAlarm } from '../utils/scheduler.js';
import { generateText } from '../utils/llm.js';
import { randomUUID } from 'node:crypto';

const createAlarmSchema = z.object({
  timeIso: z.string(),
  message: z.string().default('Alarm'),
});

const linkedinDraftSchema = z.object({
  topic: z.string(),
  tone: z.string().default('professional, friendly'),
});

export default function tasksRouter(io: SocketIOServer) {
  const router = express.Router();

  router.get('/alarms', async (_req, res) => {
    await db.read();
    const alarms = (db.data?.alarms || []).sort((a: Alarm, b: Alarm) => a.timeIso.localeCompare(b.timeIso));
    res.json({ alarms });
  });

  router.post('/alarms', async (req, res) => {
    const parsed = createAlarmSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid body', details: parsed.error.flatten() });
    }

    const { timeIso, message } = parsed.data;
    const id = randomUUID();
    const alarm: Alarm = {
      id,
      timeIso,
      message,
      active: true,
      createdAtIso: new Date().toISOString(),
    };

    await db.read();
    db.data!.alarms.push(alarm);
    await db.write();

    const ok = scheduleAlarm(io, alarm);
    if (!ok) {
      return res.status(400).json({ error: 'Invalid time or time in the past' });
    }

    res.status(201).json({ alarm });
  });

  router.delete('/alarms/:id', async (req, res) => {
    const { id } = req.params;
    await db.read();
    const idx = db.data!.alarms.findIndex((a: Alarm) => a.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Not found' });

    cancelAlarm(id);
    db.data!.alarms.splice(idx, 1);
    await db.write();
    res.json({ ok: true });
  });

  router.post('/linkedin/draft', async (req, res) => {
    const parsed = linkedinDraftSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid body', details: parsed.error.flatten() });
    }

    const { topic, tone } = parsed.data;
    const prompt = `Write a concise LinkedIn post about: "${topic}". Tone: ${tone}. Include a clear hook, 3-5 short insights, and a call to action. Keep under 180 words. Avoid hashtags unless essential.`;
    try {
      const text = await generateText(prompt);
      res.json({ draft: text });
    } catch (e) {
      res.status(500).json({ error: 'Failed to generate draft' });
    }
  });

  return router;
} 