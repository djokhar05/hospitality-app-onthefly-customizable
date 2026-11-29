/**
 * Utility to sanitize sensitive data from audit log payloads before returning to the admin UI.
 * Recursively walks an object and replaces known sensitive field values with "***".
 */

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'email',
  'phone',
  'name',
  'address',
  'emergencyContactName',
  'emergencyContactPhone',
  'gender',
  'bio',
]);

/**
 * Recursively sanitize an object by masking sensitive fields.
 * Returns a new object (immutable).
 */
export function sanitizeAuditPayload(obj: any): any {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeAuditPayload);

  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(key)) {
      result[key] = '***';
    } else if (value && typeof value === 'object') {
      result[key] = sanitizeAuditPayload(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}