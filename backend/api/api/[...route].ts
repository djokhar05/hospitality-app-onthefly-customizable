/**
 * Vercel serverless adapter for the Hospitality API.
 *
 * The Lambda handlers in `functions/**` expect an API Gateway proxy event
 * (`{ httpMethod, path, pathParameters, queryStringParameters, headers, body,
 * requestContext }`) and return an API Gateway proxy result
 * (`{ statusCode, headers, body }`). This file bridges Vercel's Node
 * `(req, res)` contract to that shape — the same translation `local-dev.ts`
 * performs for local development.
 *
 * Routing is delegated to `vercel/routes.generated.ts`, which is generated
 * from the ROUTES table in `local-dev.ts` and uses *static* imports so that
 * Vercel's bundler can trace every handler.
 *
 * Deployed URL layout (vercel.json rewrites `/prod/*` → `/api/prod/*`):
 *   https://<project>.vercel.app/prod/flats   → handler GET /flats
 */

import { HANDLER_MODULES, matchRoute } from '../vercel/routes.generated';
import { verifyAccessToken } from '../lib/auth';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key, X-Requested-With, X-Tracking-Ref',
  'Access-Control-Expose-Headers': 'Idempotency-Key, X-Tracking-Ref',
};

/**
 * Rebuild the request path from the catch-all segment.
 *
 * Vercel gives us `req.query.route` = ['prod', 'flats', 'abc'] for
 * `/prod/flats/abc`. We must not use `req.url` because vercel.json rewrites
 * replace it with the destination path.
 */
function resolvePath(req: any): string {
  if (typeof req.query?.__apiPath === 'string') {
    const pathname = req.query.__apiPath;
    return pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  }

  const url = typeof req.url === 'string' ? req.url : '';
  const urlPath = url.split('?')[0];

  if (urlPath && urlPath !== '/') {
    const pathname = urlPath.startsWith('/api/')
      ? urlPath.slice(4)
      : urlPath;
    return pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  }

  const raw = req.query?.route;
  const segments = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const pathname = '/' + segments.map((s: string) => String(s)).join('/');
  return pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
}

/** Query string params minus the synthetic `route` catch-all key. */
function resolveQuery(req: any): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(req.query || {})) {
    if (key === 'route') continue;
    out[key] = Array.isArray(value) ? String(value[value.length - 1]) : String(value);
  }
  return out;
}

/**
 * Vercel parses JSON bodies for us, but API Gateway hands handlers a raw
 * string. `lib/responses.parseBody` accepts either, so passing the parsed
 * value straight through is both correct and cheaper.
 */
function resolveBody(req: any): any {
  const method = (req.method || 'GET').toUpperCase();
  if (!['POST', 'PUT', 'PATCH'].includes(method)) return null;

  const body = req.body;
  if (body === undefined || body === null) return null;
  if (typeof body === 'string') return body || null;
  if (Buffer.isBuffer(body)) return body.toString('utf8') || null;
  if (typeof body === 'object') return JSON.stringify(body);
  return null;
}

/**
 * Simulates the JWT Authorizer Lambda that API Gateway runs before the
 * handler: decode the token payload and expose it as
 * `event.requestContext.authorizer`.
 */
function resolveAuthorizer(headers: Record<string, any>): Record<string, any> {
  const authHeader: string =
    String(headers['authorization'] || headers['Authorization'] || '').trim();
  const authorizer: Record<string, any> = {};
  if (!authHeader) return authorizer;

  try {
    if (!/^Bearer\s+/i.test(authHeader)) return authorizer;
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    const payload = verifyAccessToken(token);
    authorizer.adminId = payload.sub;
    authorizer.email = payload.email;
    authorizer.name = payload.name || '';
    authorizer.role = payload.role;
    authorizer.permissions = payload.permissions || [];
  } catch {
    // Invalid or expired tokens produce an empty authorizer.
  }
  return authorizer;
}

function sendJson(res: any, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    res.setHeader(key, value);
  }
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: any, res: any) {
  // ── CORS preflight ──────────────────────────────────────────
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    for (const [key, value] of Object.entries(CORS_HEADERS)) {
      res.setHeader(key, value);
    }
    res.setHeader('Access-Control-Max-Age', '86400');
    res.end();
    return;
  }

  const method = (req.method || 'GET').toUpperCase();
  const pathname = resolvePath(req);

  // Health endpoints make the deployed base URL immediately testable.
  if (
    method === 'GET' &&
    (
      pathname === '/' ||
      pathname === '/health' ||
      pathname === '/healthz' ||
      pathname === '/api/healthz'
    )
  ) {
    sendJson(res, 200, {
      status: 'ok',
      service: 'hospitality-api',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // Route paths are declared without the API Gateway stage prefix.
  const routePath = pathname.startsWith('/prod')
    ? pathname.slice(5) || '/'
    : pathname;

  // ── Local-disk upload endpoints do not exist on Vercel ───────
  // Uploads go straight to S3 when AWS_EXECUTION_ENV is set (see VERCEL.md).
  if (routePath.startsWith('/upload-local/') || routePath.startsWith('/uploads/')) {
    sendJson(res, 501, {
      success: false,
      error: {
        message:
          'Local file storage is not available on Vercel. Set AWS_EXECUTION_ENV so uploads use S3.',
      },
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // ── Scheduler authorization ─────────────────────────────────
  // Vercel Cron supplies CRON_SECRET as a Bearer token. Signed-in
  // super admins may also invoke the job manually.
  if (method === 'POST' && routePath === '/scheduler') {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = String(
      (req.headers || {})['authorization'] ||
      (req.headers || {})['Authorization'] ||
      '',
    ).trim();
    const cronAuthorized =
      !!cronSecret &&
      /^Bearer\s+/i.test(authHeader) &&
      authHeader.replace(/^Bearer\s+/i, '').trim() === cronSecret;

    const verifiedAuthorizer = resolveAuthorizer(req.headers || {});
    const adminAuthorized = verifiedAuthorizer.role === 'super_admin';

    if (!cronAuthorized && !adminAuthorized) {
      sendJson(res, 401, {
        success: false,
        error: { message: 'Unauthorized' },
        timestamp: new Date().toISOString(),
      });
      return;
    }
  }

  // ── Route lookup ────────────────────────────────────────────
  const route = matchRoute(method, pathname);
  if (!route) {
    sendJson(res, 404, {
      success: false,
      error: { message: `Route not found: ${method} ${pathname}` },
      timestamp: new Date().toISOString(),
    });
    return;
  }

  const mod = HANDLER_MODULES[route.file];
  if (!mod || typeof mod.handler !== 'function') {
    sendJson(res, 500, {
      success: false,
      error: { message: `No 'handler' export in ${route.file}` },
      timestamp: new Date().toISOString(),
    });
    return;
  }

  const headers = (req.headers || {}) as Record<string, any>;
  const forwardedFor = headers['x-forwarded-for'];

  const event = {
    httpMethod: method,
    path: pathname,
    resource: pathname,
    pathParameters: route.params,
    queryStringParameters: resolveQuery(req),
    headers,
    body: resolveBody(req),
    requestContext: {
      stage: 'prod',
      authorizer: resolveAuthorizer(headers),
      identity: {
        sourceIp:
          (typeof forwardedFor === 'string' ? forwardedFor.split(',')[0].trim() : null) ||
          '0.0.0.0',
      },
    },
  };

  try {
    const result = await mod.handler(event);
    const statusCode = result?.statusCode || 200;
    const responseHeaders = result?.headers || {};
    const responseBody = result?.body ?? '';

    res.statusCode = statusCode;
    for (const [key, value] of Object.entries(CORS_HEADERS)) {
      res.setHeader(key, value);
    }
    for (const [key, value] of Object.entries(responseHeaders)) {
      res.setHeader(key, value as string);
    }
    res.end(responseBody);
  } catch (err: any) {
    console.error(`✗ Error in ${route.file}:`, err);
    sendJson(res, 500, {
      success: false,
      error: { message: err?.message || 'Internal server error' },
      timestamp: new Date().toISOString(),
    });
  }
}
