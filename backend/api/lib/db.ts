/**
 * MongoDB connection helper — uses a cached singleton connection
 * to avoid reconnecting on every Lambda invocation (warm start optimization).
 */
import { MongoClient, Db } from 'mongodb';

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;

const MONGODB_URI = process.env.MONGODB_URI || '';
const DB_NAME = process.env.DB_NAME || 'hospitality';

export async function getDb(): Promise<Db> {
  if (cachedDb) return cachedDb;

  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is not set');
  }

  if (!cachedClient) {
    cachedClient = new MongoClient(MONGODB_URI, {
      maxPoolSize: 1, // Lambda has limited connections
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
    await cachedClient.connect();
  }

  cachedDb = cachedClient.db(DB_NAME);
  return cachedDb;
}

/**
 * Ensure indexes are created for the collections.
 * Called at cold start.
 */
export async function ensureIndexes(): Promise<void> {
  const db = await getDb();

  // Unique indexes
  await db.collection('admins').createIndex({ email: 1 }, { unique: true });
  await db.collection('guests').createIndex({ email: 1 }, { unique: true });
  await db.collection('flats').createIndex({ slug: 1 }, { unique: true });

  // Query indexes
  await db.collection('bookings').createIndex({ bookingRef: 1 }, { unique: true });
  await db.collection('bookings').createIndex({ flatId: 1, checkIn: 1, checkOut: 1 });
  await db.collection('bookings').createIndex({ 'guest.email': 1 });
  await db.collection('bookings').createIndex({ bookingStatus: 1, checkIn: 1 });
  await db.collection('bookings').createIndex({ createdAt: -1 });

  await db.collection('inquiries').createIndex({ createdAt: -1 });
  await db.collection('testimonials').createIndex({ isApproved: 1, createdAt: -1 });
  await db.collection('gallery').createIndex({ sortOrder: 1 });
  await db.collection('activity_logs').createIndex({ createdAt: -1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 }); // 90-day TTL
  await db.collection('audit_logs').createIndex({ timestamp: -1 });
  await db.collection('audit_logs').createIndex({ actor: 1, timestamp: -1 });
  await db.collection('audit_logs').createIndex({ resource: 1, timestamp: -1 });
  await db.collection('promo_codes').createIndex({ code: 1 }, { unique: true });
  await db.collection('settings').createIndex({ key: 1 }, { unique: true });
  await db.collection('content').createIndex({ pageId: 1, section: 1 }, { unique: true });
}

export async function closeConnection(): Promise<void> {
  if (cachedClient) {
    await cachedClient.close();
    cachedClient = null;
    cachedDb = null;
  }
}