/**
 * Activity log helper — records user-facing actions (guest bookings, extensions, inquiries).
 * Activity logs have a 90-day TTL set by a MongoDB index.
 */
import { getDb } from './db';

interface ActivityLogEntry {
  type: string;
  bookingRef?: string;
  guestEmail?: string;
  description: string;
  metadata?: any;
}

export async function logActivity(entry: ActivityLogEntry): Promise<void> {
  const db = await getDb();
  await db.collection('activity_logs').insertOne({
    ...entry,
    createdAt: new Date(),
  });
}