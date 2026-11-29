/**
 * Local development server for Hospitality API.
 *
 * Simulates API Gateway locally so you can test Lambda functions
 * without deploying to AWS.
 *
 * Usage:
 *   1. Create a .env file in backend/api/ with:
 *      MONGODB_URI=mongodb://localhost:27017/hospitality-dev
 *      REDIS_URL=redis://default:... (from Upstash)
 *      RESEND_API_KEY=re_... (from Resend)
 *      JWT_SECRET=... (generate with openssl rand -base64 32)
 *      JWT_REFRESH_SECRET=... (generate with openssl rand -base64 32)
 *      WEBSITE_URL=http://localhost:5173
 *      ADMIN_URL=http://localhost:5173/admin
 *      EMAIL_FROM=Your Company <noreply@yourdomain.com>
 *      DB_NAME=hospitality-dev
 *
 *   2. Run: npx tsx local-dev.ts
 *      (or: npm run dev  if you add the script to package.json)
 *
 *   3. API is at http://localhost:3000
 *      Admin panel: set VITE_API_URL=http://localhost:3000/prod
 */


import * as http from 'http';
import * as fs from 'fs';
import * as path from 'path';

// Hosting platforms (Render, Railway, Fly, Heroku) inject the port to bind to.
const PORT = Number(process.env.PORT) || 3000;
const __dirname = path.dirname(new URL(import.meta.url).pathname);
const UPLOADS_DIR = path.join(__dirname, 'uploads');

// Ensure uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

process.env.NODE_ENV = process.env.NODE_ENV || 'development';
process.env.ALLOW_ANY_OTP = process.env.ALLOW_ANY_OTP || 'true';

// ── Load .env file ─────────────────────────────────────────────
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf-8').split('\n');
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
  console.error('   Create a .env file in backend/api/ with these values');
  console.error('   (You can copy the values from AWS SSM Parameter Store)');
  process.exit(1);
}

// ── Route table ────────────────────────────────────────────────
interface RouteEntry {
  file: string;
  params: Record<string, string>;
}

const ROUTES: Record<string, string> = {
  'POST /auth/login': './functions/auth/login/index.ts',
  'POST /auth/refresh': './functions/auth/refresh/index.ts',
  'POST /auth/logout': './functions/auth/logout/index.ts',
  'GET /auth/me': './functions/auth/me/index.ts',

  'GET /flats': './functions/flats/list/index.ts',
  'GET /flats/{id}': './functions/flats/get/index.ts',
  'POST /flats': './functions/flats/create/index.ts',
  'PUT /flats/{id}': './functions/flats/update/index.ts',
  'DELETE /flats/{id}': './functions/flats/delete/index.ts',
  'GET /flats/{id}/freeup-check': './functions/flats/freeup-check/index.ts',
  'POST /flats/{id}/freeup': './functions/flats/freeup/index.ts',

  'GET /bookings': './functions/bookings/list/index.ts',
  'POST /bookings': './functions/bookings/create/index.ts',
  'POST /bookings/upload-proof': './functions/bookings/upload-proof/index.ts',
  'POST /bookings/mark-paid': './functions/bookings/mark-paid/index.ts',
  'GET /bookings/availability': './functions/bookings/availability/index.ts',
  'GET /bookings/{id}': './functions/bookings/get/index.ts',
  'GET /bookings/{id}/invoice': './functions/bookings/invoice/index.ts',
  'PUT /bookings/{id}': './functions/bookings/update-status/index.ts',

  'GET /admin': './functions/admin/list/index.ts',
  'POST /admin': './functions/admin/create/index.ts',
  'PUT /admin/{id}': './functions/admin/update/index.ts',
  'DELETE /admin/{id}': './functions/admin/delete/index.ts',

  'GET /admins': './functions/admin/list/index.ts',
  'POST /admins': './functions/admin/create/index.ts',
  'PUT /admins/{id}': './functions/admin/update/index.ts',
  'DELETE /admins/{id}': './functions/admin/delete/index.ts',

  'POST /guests/register': './functions/guests/register/index.ts',
  'POST /guests/login': './functions/guests/login/index.ts',
  'GET /guests/dashboard': './functions/guests/dashboard/index.ts',

  'GET /gallery': './functions/gallery/list/index.ts',
  'POST /gallery': './functions/gallery/upload/index.ts',
  'PATCH /gallery/{id}': './functions/gallery/update/index.ts',
  'DELETE /gallery/{id}': './functions/gallery/delete/index.ts',

  'GET /content': './functions/content/get/index.ts',
  'PUT /content': './functions/content/update/index.ts',

  'GET /settings': './functions/settings/get/index.ts',
  'PUT /settings': './functions/settings/update/index.ts',
  'GET /settings/bank-details': './functions/settings/bank-details/index.ts',
  'GET /settings/social': './functions/settings/social/index.ts',

  'GET /branding': './functions/branding/get/index.ts',

  'GET /inquiries': './functions/inquiries/list/index.ts',
  'POST /inquiries': './functions/inquiries/submit/index.ts',
  'PUT /inquiries/{id}': './functions/inquiries/update-status/index.ts',

  'GET /testimonials': './functions/testimonials/list/index.ts',
  'POST /testimonials': './functions/testimonials/submit/index.ts',
  'PUT /testimonials/{id}': './functions/testimonials/moderate/index.ts',
  'DELETE /testimonials/{id}': './functions/testimonials/moderate/index.ts',

  'GET /promo-codes': './functions/promo-codes/list/index.ts',
  'POST /promo-codes': './functions/promo-codes/create/index.ts',
  'POST /promo-codes/validate': './functions/promo-codes/validate/index.ts',

  'POST /extensions': './functions/extensions/create/index.ts',
  'POST /extensions/confirm': './functions/extensions/confirm/index.ts',
  'POST /extensions/mark-paid': './functions/extensions/mark-paid/index.ts',

  'GET /housekeeping': './functions/housekeeping/today/index.ts',
  'POST /housekeeping': './functions/housekeeping/update/index.ts',
  'POST /housekeeping/update': './functions/housekeeping/update/index.ts',

  'POST /tracking/request-otp': './functions/tracking/request-otp/index.ts',
  'POST /tracking/verify-otp': './functions/tracking/verify-otp/index.ts',

  'GET /logs/activity': './functions/activity-logs/list/index.ts',
  'GET /logs/audit': './functions/audit-logs/list/index.ts',
  'POST /notifications': './functions/notifications/index.ts',
  'POST /scheduler': './functions/scheduler/index.ts',

  'POST /upload': './functions/upload/index.ts',

  'GET /finance/stats': './functions/finance/stats/index.ts',
};

function matchRoute(method: string, url: string): RouteEntry | null {
  let cleanPath = url;
  if (cleanPath.startsWith('/prod')) {
    cleanPath = cleanPath.slice(5) || '/';
  }

  const key = `${method} ${cleanPath}`;
  if (ROUTES[key]) {
    return { file: ROUTES[key], params: {} };
  }

  for (const [routeKey, file] of Object.entries(ROUTES)) {
    const [routeMethod, routePath] = routeKey.split(' ');
    if (routeMethod !== method) continue;

    const routeParts = routePath.split('/');
    const pathParts = cleanPath.split('/');
    if (routeParts.length !== pathParts.length) continue;

    const params: Record<string, string> = {};
    let match = true;
    for (let i = 0; i < routeParts.length; i++) {
      if (routeParts[i].startsWith('{') && routeParts[i].endsWith('}')) {
        params[routeParts[i].slice(1, -1)] = pathParts[i];
      } else if (routeParts[i] !== pathParts[i]) {
        match = false;
        break;
      }
    }
    if (match) return { file, params };
  }

  return null;
}

// ── Cache for loaded modules ───────────────────────────────────
const moduleCache = new Map<string, any>();

async function loadHandler(filePath: string) {
  if (moduleCache.has(filePath)) {
    return moduleCache.get(filePath);
  }
  const fullPath = path.resolve(__dirname, filePath);
  const mod = await import(fullPath);
  moduleCache.set(filePath, mod);
  return mod;
}

// ── Server ─────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  // CORS preflight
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

  // ── Local file upload/static serving (bypasses route table) ──
  const _url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  // ── Health check (used by Render/Railway/Fly probes) ────────
  // Intentionally does not touch MongoDB or Redis so a probe can never
  // fail because of a slow cold-start connection.
  if (req.method === 'GET' && (_url.pathname === '/health' || _url.pathname === '/healthz')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', uptime: Math.floor(process.uptime()) }));
    return;
  }

  // PUT /upload-local/uploads/{key} — save file to disk
  if (req.method === 'PUT' && _url.pathname.startsWith('/upload-local/')) {
    const key = _url.pathname.replace('/upload-local/', '');
    const safeKey = key.replace(/\.\.\//g, '').replace(/[^a-zA-Z0-9\/._-]/g, '');
    const filePath = path.join(UPLOADS_DIR, safeKey);

    // Ensure the subdirectory exists
    fs.mkdirSync(path.dirname(filePath), { recursive: true });

    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      fs.writeFileSync(filePath, Buffer.concat(chunks));
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key',
      });
      res.end(JSON.stringify({ success: true, key: safeKey }));
    });
    return;
  }

  // GET /uploads/{key} — serve uploaded file
  if (req.method === 'GET' && _url.pathname.startsWith('/uploads/')) {
    const key = _url.pathname.replace('/uploads/', '');
    const safeKey = key.replace(/\.\.\//g, '').replace(/[^a-zA-Z0-9\/._-]/g, '');
    const filePath = path.join(UPLOADS_DIR, safeKey);
    if (fs.existsSync(filePath)) {
      res.writeHead(200, {
        'Content-Type': 'image/jpeg',
        'Access-Control-Allow-Origin': '*',
      });
      fs.createReadStream(filePath).pipe(res);
    } else {
      res.writeHead(404, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(JSON.stringify({ success: false, error: { message: 'File not found' } }));
    }
    return;
  }

  // Parse body
  let body: string | null = null;
  if (['POST', 'PUT', 'PATCH'].includes(req.method || '')) {
    body = await new Promise((resolve) => {
      let data = '';
      req.on('data', (chunk: string) => (data += chunk));
      req.on('end', () => resolve(data || null));
    });
  }

  // Match route
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const route = matchRoute(req.method || 'GET', url.pathname);

  if (!route) {
    res.writeHead(404, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key',
    });
    res.end(JSON.stringify({
      success: false,
      error: { message: `Route not found: ${req.method} ${url.pathname}` },
      timestamp: new Date().toISOString(),
    }));
    return;
  }

  // Build API Gateway event — if Authorization header is present, simulate authorizer
  const authHeader: string = (req.headers['authorization'] || req.headers['Authorization'] || '') as string;
  const authorizer: any = {};
  if (authHeader) {
    // Decode the JWT payload (middle part) to extract admin info
    try {
      const token = authHeader.replace('Bearer ', '');
      const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
      authorizer.adminId = payload.sub;
      authorizer.email = payload.email;
      authorizer.role = payload.role;
      authorizer.permissions = payload.permissions || [];
    } catch {
      // Token invalid, authorizer stays empty
    }
  }

  const event = {
    httpMethod: req.method,
    path: url.pathname,
    resource: url.pathname,
    pathParameters: route.params,
    queryStringParameters: Object.fromEntries(url.searchParams),
    headers: req.headers as Record<string, string>,
    body,
    requestContext: {
      stage: 'prod',
      authorizer,
      identity: { sourceIp: req.socket?.remoteAddress || '127.0.0.1' },
    },
  };

  try {
    const mod = await loadHandler(route.file);
    if (!mod.handler) throw new Error(`No 'handler' export in ${route.file}`);

    console.log(`→ ${req.method} ${url.pathname}`);
    const result = await mod.handler(event);
    const statusCode = result.statusCode || 200;
    const headers = result.headers || {};
    const responseBody = result.body || '';

    res.writeHead(statusCode, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key',
      ...headers,
    });
    res.end(responseBody);
    console.log(`← ${statusCode}`);
  } catch (err: any) {
    console.error(`✗ Error in ${route.file}:`, err.message);
    res.writeHead(500, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key',
    });
    res.end(JSON.stringify({
      success: false,
      error: { message: err.message || 'Internal server error' },
      timestamp: new Date().toISOString(),
    }));
  }
});

server.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════╗
║   🚀 Hospitality API — Local Development Server         ║
║                                                      ║
║   API:      http://localhost:${PORT}                 ║
║   Admin:    http://localhost:${PORT}/prod            ║
║                                                      ║
║   Routes:   ${Object.keys(ROUTES).length} loaded     ║
║   DB:       ${process.env.DB_NAME || 'hospitality'}     ║
║                                                      ║
║   Press Ctrl+C to stop                               ║
╚══════════════════════════════════════════════════════╝
  `);
});