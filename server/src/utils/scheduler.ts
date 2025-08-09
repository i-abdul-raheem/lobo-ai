import schedule, { Job } from 'node-schedule';
import { Server as SocketIOServer } from 'socket.io';
import { db } from './db.js';
import type { Alarm } from './db.js';

const scheduledJobs = new Map<string, Job>();

export function initScheduler(io: SocketIOServer): void {
  if (!db.data) return;
  const now = Date.now();
  for (const alarm of db.data.alarms) {
    if (alarm.active && new Date(alarm.timeIso).getTime() > now) {
      scheduleAlarm(io, alarm);
    }
  }
}

export function scheduleAlarm(io: SocketIOServer, alarm: Alarm): boolean {
  const runAt = new Date(alarm.timeIso);
  if (Number.isNaN(runAt.getTime()) || runAt.getTime() <= Date.now()) {
    return false;
  }

  const job = schedule.scheduleJob(runAt, async () => {
    io.emit('alarm:trigger', { id: alarm.id, message: alarm.message, timeIso: alarm.timeIso });
    const data = db.data;
    if (!data) return;
    for (const a of data.alarms) {
      if (a.id === alarm.id) {
        a.active = false;
        await db.write();
        break;
      }
    }
    scheduledJobs.delete(alarm.id);
  });

  scheduledJobs.set(alarm.id, job);
  return true;
}

export function cancelAlarm(id: string): boolean {
  const job = scheduledJobs.get(id);
  if (job) {
    job.cancel();
    scheduledJobs.delete(id);
    return true;
  }
  return false;
} 