/**
 * Authentication utilities — JWT signing/verification, bcrypt hashing, ACL helpers.
 */
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-in-production';

// ── Password Hashing ───────────────────────────────────────────

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ── JWT Tokens ─────────────────────────────────────────────────

export interface JwtPayload {
  sub: string;       // admin ID
  email: string;
  name: string;
  role: string;
  permissions: string[];
  type: 'access' | 'refresh';
}

export function signAccessToken(payload: Omit<JwtPayload, 'type'>): string {
  return jwt.sign(
    { ...payload, type: 'access' },
    JWT_SECRET,
    { expiresIn: '15m' },
  );
}

export function signRefreshToken(payload: Omit<JwtPayload, 'type'>): string {
  return jwt.sign(
    { ...payload, type: 'refresh' },
    JWT_REFRESH_SECRET,
    { expiresIn: '7d' },
  );
}

export function verifyAccessToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
}

export function verifyRefreshToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_REFRESH_SECRET) as JwtPayload;
}

// ── Admin Role Definitions ─────────────────────────────────────

export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  MANAGER: 'manager',
  CONTENT_EDITOR: 'content_editor',
  HOUSEKEEPER: 'housekeeper',
  VIEWER: 'viewer',
} as const;

export const ROLE_PERMISSIONS: Record<string, string[]> = {
  [ROLES.SUPER_ADMIN]: ['*', 'admins:read', 'admins:write', 'admins:manage'],
  [ROLES.ADMIN]: [
    'admins:read',
    'flats:read', 'flats:write',
    'bookings:read', 'bookings:write',
    'inquiries:read', 'inquiries:write',
    'testimonials:read', 'testimonials:write',
    'gallery:read', 'gallery:write',
    'content:read', 'content:write',
    'settings:read',
    'promo:read', 'promo:write',
    'housekeeping:read', 'housekeeping:write',
    'activity:read', 'audit:read',
    'guests:read', 'guests:write',
  ],
  [ROLES.MANAGER]: [
    'flats:read', 'flats:write', 'flats:delete',
    'bookings:read', 'bookings:write', 'bookings:delete',
    'inquiries:read', 'inquiries:write',
    'testimonials:read', 'testimonials:write',
    'gallery:read', 'gallery:write',
    'content:read', 'content:write',
    'settings:read', 'settings:write',
    'promo:read', 'promo:write',
    'housekeeping:read', 'housekeeping:write',
    'activity:read', 'audit:read',
    'guests:read', 'guests:write',
  ],
  [ROLES.CONTENT_EDITOR]: [
    'flats:read',
    'bookings:read',
    'testimonials:read', 'testimonials:write',
    'gallery:read', 'gallery:write',
    'content:read', 'content:write',
    'inquiries:read',
    'activity:read',
  ],
  [ROLES.HOUSEKEEPER]: [
    'bookings:read',
    'housekeeping:read', 'housekeeping:write',
    'flats:read',
  ],
  [ROLES.VIEWER]: [
    'flats:read',
    'bookings:read',
    'testimonials:read',
    'gallery:read',
    'content:read',
    'inquiries:read',
    'activity:read',
    'guests:read',
  ],
};

// ── ACL Helper ─────────────────────────────────────────────────

export function hasPermission(role: string, requiredPermission: string): boolean {
  const permissions = ROLE_PERMISSIONS[role] || [];

  // Super Admin has everything
  if (permissions.includes('*')) return true;

  // Check exact permission match
  if (permissions.includes(requiredPermission)) return true;

  // Check wildcard match (e.g., "flats:*" matches "flats:read")
  const [resource] = requiredPermission.split(':');
  if (permissions.includes(`${resource}:*`)) return true;

  return false;
}

export function requirePermission(requiredPermission: string) {
  return (role: string): boolean => {
    return hasPermission(role, requiredPermission);
  };
}

// ── OTP Generation ─────────────────────────────────────────────

export function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export function hashOtp(otp: string): string {
  return bcrypt.hashSync(otp, 10);
}

export function verifyOtp(otp: string, hash: string): boolean {
  return bcrypt.compareSync(otp, hash);
}

// ── Booking Reference Generation ───────────────────────────────

export function generateBookingRef(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `MCF-${year}${month}${day}-${random}`;
}

// ── Tracking Token Generation ──────────────────────────────────

export function generateTrackingToken(): string {
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `TRK-${random}`;
}