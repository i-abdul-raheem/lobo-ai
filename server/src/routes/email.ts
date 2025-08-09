import express from 'express';
import { ImapFlow } from 'imapflow';
import { getConfig } from '../utils/config.js';

const router = express.Router();

type InboxItem = { uid: number; subject?: string | undefined; from?: string | undefined; date?: string | undefined; seen: boolean };

router.get('/inbox', async (req, res) => {
  const limit = Math.max(1, Math.min(50, parseInt(String(req.query.limit || '20'), 10)));
  const cfg = getConfig();
  if (!cfg.imap.host || !cfg.imap.port || !cfg.imap.user || !cfg.imap.password) {
    return res.status(400).json({ error: 'IMAP not configured' });
  }

  const client = new ImapFlow({
    host: cfg.imap.host,
    port: cfg.imap.port,
    secure: cfg.imap.secure,
    auth: { user: cfg.imap.user, pass: cfg.imap.password },
  });

  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    try {
      const status = await client.status('INBOX', { messages: true, uidNext: true });
      const total = status.messages || 0;
      const startSeq = total > limit ? `${total - limit + 1}:*` : '1:*';

      const results: InboxItem[] = [];

      for await (const msg of client.fetch(startSeq, { envelope: true, uid: true, flags: true, internalDate: true })) {
        const fromAddr = (msg.envelope?.from || [])
          .map((a) => a.name || a.address)
          .filter((v): v is string => Boolean(v))
          .join(', ');
        const item: InboxItem = {
          uid: Number(msg.uid),
          subject: msg.envelope?.subject || undefined,
          from: fromAddr || undefined,
          date: (msg.internalDate instanceof Date ? msg.internalDate.toISOString() : undefined),
          seen: Array.isArray(msg.flags) ? msg.flags.includes('Seen') : (msg.flags instanceof Set ? msg.flags.has('Seen') : false),
        };
        results.push(item);
      }

      results.sort((a, b) => b.uid - a.uid);
      res.json({ emails: results.slice(0, limit) });
    } finally {
      lock.release();
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch inbox' });
  } finally {
    await client.logout().catch(() => undefined);
  }
});

export default router; 