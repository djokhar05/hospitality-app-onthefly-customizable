/**
 * Local development server for Hospitality API.
 * 
 * Simulates API Gateway locally so you can test Lambda functions
 * without deploying to AWS.
 * 
 * Usage:
 *   1. Set your environment variables in a .env file:
 *      MONGODB_URI=mongodb://localhost:27017/hospitality-dev
 *      REDIS_URL=redis://default:...@...redis... (same as prod)
 *      RESEND_API_KEY=re_... (same as prod)
 *      JWT_SECRET=... (same as prod)
 *      JWT_REFRESH_SECRET=... (same as prod)
 *      WEBSITE_URL=https://yourcompany.com
 *      ADMIN_URL=https://admin.yourcompany.com
 *      EMAIL_FROM=Your Company <noreply@yourcompany.com>
 *      DB_NAME=hospitality-dev
 * 
 *   2. Run: node local-dev.mjs
 * 
 *   3. API is available at http://localhost:3000
 *      Admin panel connects to http://localhost:3000/prod
 *      (Set VITE_API_URL=http://localhost:3000/prod in admin .env)
 */

import { createServer } from 'http';
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

// ── Load .env file if it exists ────────────────────────────────
const envPath = resolve(__dirname, '.env');
if (existsSync(envPath)) {
  const lines = readFileSync(envPath, 'utf-8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const eqIndex = trimmed.indexOf('=');
      if (eqIndex > 0) {
        const key = trimmed.slice(0, eqIndex).trim();
        const value = trimmed.slice(eqIndex + 1).trim();
        process.env[key] = value;
      }
    }
  }
  console.log('📄 Loaded .env file');
}

// Check required env vars
const required = ['MONGODB_URI', 'JWT_SECRET', 'JWT_REFRESH_SECRET'];
const missing = required.filter(k => !process.env[k]);
if (missing.length > 0) {
  console.error(`❌ Missing required env vars: ${missing.join(', ')}`);
  console.error('   Create a .env file or set them manually');
  process.exit(1);
}

// ── Route map: URL path → Lambda function file ─────────────────
// Each function's handler will be imported dynamically
const ROUTES = {
  // Auth
  'POST /auth/login': './functions/auth/login/index.ts',
  'POST /auth/refresh': './functions/auth/refresh/index.ts',
  'POST /auth/logout': './functions/auth/logout/index.ts',
  'GET /auth/me': './functions/auth/me/index.ts',

  // Flats
  'GET /flats': './functions/flats/list/index.ts',
  'GET /flats/{id}': './functions/flats/get/index.ts',
  'POST /flats': './functions/flats/create/index.ts',
  'PUT /flats/{id}': './functions/flats/update/index.ts',
  'DELETE /flats/{id}': './functions/flats/delete/index.ts',
  'GET /flats/{id}/freeup-check': './functions/flats/freeup-check/index.ts',
  'POST /flats/{id}/freeup': './functions/flats/freeup/index.ts',

  // Bookings
  'GET /bookings': './functions/bookings/list/index.ts',
  'POST /bookings': './functions/bookings/create/index.ts',
  'POST /bookings/upload-proof': './functions/bookings/upload-proof/index.ts',
  'POST /bookings/mark-paid': './functions/bookings/mark-paid/index.ts',
  'GET /bookings/availability': './functions/bookings/availability/index.ts',
  'GET /bookings/{id}': './functions/bookings/get/index.ts',
  'GET /bookings/{id}/invoice': './functions/bookings/invoice/index.ts',
  'PUT /bookings/{id}': './functions/bookings/update-status/index.ts',

  // Admin
  'GET /admin': './functions/admin/list/index.ts',
  'POST /admin': './functions/admin/create/index.ts',
  'PUT /admin/{id}': './functions/admin/update/index.ts',
  'DELETE /admin/{id}': './functions/admin/delete/index.ts',

  'GET /admins': './functions/admin/list/index.ts',
  'POST /admins': './functions/admin/create/index.ts',
  'PUT /admins/{id}': './functions/admin/update/index.ts',
  'DELETE /admins/{id}': './functions/admin/delete/index.ts',

  // Guests
  'POST /guests/register': './functions/guests/register/index.ts',
  'POST /guests/login': './functions/guests/login/index.ts',
  'GET /guests/dashboard': './functions/guests/dashboard/index.ts',

  // Gallery
  'GET /gallery': './functions/gallery/list/index.ts',
  'POST /gallery': './functions/gallery/upload/index.ts',
  'DELETE /gallery/{id}': './functions/gallery/delete/index.ts',

  // Content
  'GET /content': './functions/content/get/index.ts',
  'PUT /content': './functions/content/update/index.ts',

  // Settings
  'GET /settings': './functions/settings/index.ts',
  'PUT /settings': './functions/settings/index.ts',
  'GET /settings/bank-details': './functions/settings/bank-details/index.ts',
  'GET /settings/social': './functions/settings/social/index.ts',

  // Inquiries
  'POST /inquiries': './functions/inquiries/index.ts',

  // Testimonials
  'GET /testimonials': './functions/testimonials/index.ts',
  'POST /testimonials': './functions/testimonials/index.ts',

  // Promo codes
  'GET /promo-codes': './functions/promo-codes/index.ts',
  'POST /promo-codes': './functions/promo-codes/index.ts',

  // Extensions
  'POST /extensions': './functions/extensions/create/index.ts',
  'POST /extensions/confirm': './functions/extensions/confirm/index.ts',
  'POST /extensions/mark-paid': './functions/extensions/mark-paid/index.ts',

  // Tracking
  'POST /tracking/request-otp': './functions/tracking/request-otp/index.ts',
  'POST /tracking/verify-otp': './functions/tracking/verify-otp/index.ts',

  // Activity logs
  'GET /activity-logs': './functions/activity-logs/list/index.ts',

  // Audit logs
  'GET /audit-logs': './functions/audit-logs/list/index.ts',

  // Notifications
  'POST /notifications': './functions/notifications/index.ts',

  // Scheduler
  'POST /scheduler': './functions/scheduler/index.ts',
// Finance
  'GET /finance/stats': './functions/finance/stats/index.ts',
};

// ── Simple URL matcher with path parameters ────────────────────
function matchRoute(method, path) {
  // Strip /prod prefix if present (admin panel sends to /prod/*)
  let cleanPath = path;
  if (cleanPath.startsWith('/prod')) {
    cleanPath = cleanPath.slice(5) || '/';
  }

  const key = `${method} ${cleanPath}`;
  
  // Direct match first
  if (ROUTES[key]) {
    return { file: ROUTES[key], params: {} };
  }

  // Wildcard match (e.g., /flats/123 matches /flats/{id})
  for (const [routeKey, file] of Object.entries(ROUTES)) {
    const [routeMethod, routePath] = routeKey.split(' ');
    if (routeMethod !== method) continue;

    const routeParts = routePath.split('/');
    const pathParts = cleanPath.split('/');

    if (routeParts.length !== pathParts.length) continue;

    const params = {};
    let match = true;
    for (let i = 0; i < routeParts.length; i++) {
      if (routeParts[i].startsWith('{') && routeParts[i].endsWith('}')) {
        const paramName = routeParts[i].slice(1, -1);
        params[paramName] = pathParts[i];
      } else if (routeParts[i] !== pathParts[i]) {
        match = false;
        break;
      }
    }

    if (match) {
      return { file, params };
    }
  }

  return null;
}

// ── Build API Gateway event from HTTP request ──────────────────
function buildEvent(req, body, params) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  // Simulate authorizer from JWT token if present
  const authHeader = req.headers['authorization'] || req.headers['Authorization'] || '';
  const authorizer = {};
  if (authHeader) {
    try {
      const token = authHeader.replace('Bearer ', '');
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
      authorizer.adminId = payload.sub;
      authorizer.email = payload.email;
      authorizer.role = payload.role;
      authorizer.permissions = payload.permissions || [];
    } catch (e) {}
  }
  return {
    httpMethod: req.method,
    path: url.pathname,
    resource: url.pathname,
    pathParameters: params,
    queryStringParameters: Object.fromEntries(url.searchParams),
    headers: req.headers,
    body: body ? JSON.stringify(body) : null,
    requestContext: {
      stage: 'prod',
      authorizer,
      identity: {
        sourceIp: req.socket.remoteAddress || '127.0.0.1',
      },
    },
  };
}

// ── Convert Lambda response to HTTP response ────────────────────
function sendResponse(res, lambdaResponse) {
  const statusCode = lambdaResponse.statusCode || 200;
  const headers = lambdaResponse.headers || {};
  const body = lambdaResponse.body || '';

  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    ...headers,
  });
  res.end(body);
}

// ── HTTP Server ────────────────────────────────────────────────
const server = createServer(async (req, res) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key',
      'Access-Control-Max-Age': '86400',
    });
    res.end();
    return;
  }

  // Parse request body
  let body = null;
  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
    body = await new Promise((resolve) => {
      let data = '';
      req.on('data', chunk => data += chunk);
      req.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { resolve(null); }
      });
    });
  }

  // Match route
  const route = matchRoute(req.method, req.url);
  if (!route) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ 
      success: false, 
      error: { message: `Route not found: ${req.method} ${req.url}` },
      timestamp: new Date().toISOString(),
    }));
    return;
  }

  // Build event and call Lambda handler
  const event = buildEvent(req, body, route.params);
  const functionPath = resolve(__dirname, route.file);
  
  try {
    // Dynamic import with ts-node for TypeScript files
    const mod = await import(functionPath);
    const handler = mod.handler;
    
    if (!handler) {
      throw new Error(`No 'handler' export found in ${route.file}`);
    }

    console.log(`→ ${req.method} ${req.url}`);
    const result = await handler(event);
    sendResponse(res, result);
    console.log(`← ${result.statusCode}`);
  } catch (err) {
    console.error(`✗ Error in ${route.file}:`, err);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: false,
      error: { message: err.message || 'Internal server error' },
      timestamp: new Date().toISOString(),
    }));
  }
});

// ── Start server ───────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════╗
║   🚀 Hospitality API — Local Development Server        ║
║                                                     ║
║   API:      http://localhost:${PORT}                  ║
║   Admin:    http://localhost:${PORT}/prod             ║
║                                                     ║
║   Routes loaded: ${Object.keys(ROUTES).length}        ║
║                                                     ║
║   DB: ${process.env.DB_NAME || 'hospitality'}                ║
╚══════════════════════════════════════════════════════╝
  `);
});