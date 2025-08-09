import path from 'path';
import fs from 'fs';
import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node';

export type Alarm = {
  id: string;
  timeIso: string;
  message: string;
  active: boolean;
  createdAtIso: string;
};

export type DatabaseSchema = {
  alarms: Alarm[];
  settings: Record<string, unknown>;
};

const dataDir = path.resolve(process.cwd(), 'data');
const dbFilePath = path.join(dataDir, 'db.json');

export let db: Low<DatabaseSchema>;

export async function initDatabase(): Promise<void> {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const adapter = new JSONFile<DatabaseSchema>(dbFilePath);
  db = new Low<DatabaseSchema>(adapter, { alarms: [], settings: {} });
  await db.read();
  if (!db.data) {
    db.data = { alarms: [], settings: {} };
  }
  await db.write();
} 