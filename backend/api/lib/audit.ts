/**
 * Audit log helper — records immutable admin/system actions.
 * The audit_logs collection is write-once, read-many.
 */
import { getDb } from './db';

interface AuditLogEntry {
  action: 'create' | 'update' | 'delete' | 'login' | 'logout' | 'confirm_payment' | 'cancel' | 'approve' | 'reject' | 'free_up' | 'force_free_up';
  resource: string;
  resourceId: string;
  actor: {
    adminId: string;
    email: string;
    role: string;
  };
  before?: any;
  after?: any;
  ip?: string;
  userAgent?: string;
  metadata?: any;
}

export async function logAudit(entry: AuditLogEntry): Promise<void> {
  const db = await getDb();
  await db.collection('audit_logs').insertOne({
    ...entry,
    timestamp: new Date(),
  });
}

/**
 * Builds an actor object from an API Gateway event's request context.
 * The authorizer attaches admin context to event.requestContext.authorizer.
 */
export function getActorFromEvent(event: any): AuditLogEntry['actor'] | null {
  const auth = event.requestContext?.authorizer;
  if (!auth) return null;

  return {
    adminId: auth.adminId || '',
    email: auth.email || '',
    role: auth.role || '',
  };
}

export function getClientIp(event: any): string {
  return event.requestContext?.identity?.sourceIp || event.headers?.['X-Forwarded-For']?.split(',')[0]?.trim() || 'unknown';
}

export function getUserAgent(event: any): string {
  return event.headers?.['User-Agent'] || event.headers?.['user-agent'] || 'unknown';
}