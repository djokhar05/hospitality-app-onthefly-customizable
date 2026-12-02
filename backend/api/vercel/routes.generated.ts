/**
 * ⚠️ AUTO-GENERATED FILE — DO NOT EDIT BY HAND.
 *
 * Produced by `scripts/generate-routes.mjs` from the ROUTES table in
 * `local-dev.ts`. Regenerate with:
 *
 *   npm run gen:routes
 *
 * It exists because Vercel's bundler needs *static* imports of every handler;
 * local-dev.ts uses a runtime `import(variable)` which cannot be bundled.
 */

import * as h0 from '../functions/activity-logs/list/index';
import * as h1 from '../functions/admin/create/index';
import * as h2 from '../functions/admin/delete/index';
import * as h3 from '../functions/admin/list/index';
import * as h4 from '../functions/admin/update/index';
import * as h5 from '../functions/audit-logs/list/index';
import * as h6 from '../functions/auth/login/index';
import * as h7 from '../functions/auth/logout/index';
import * as h8 from '../functions/auth/me/index';
import * as h9 from '../functions/auth/refresh/index';
import * as h10 from '../functions/bookings/availability/index';
import * as h11 from '../functions/bookings/create/index';
import * as h12 from '../functions/bookings/get/index';
import * as h13 from '../functions/bookings/invoice/index';
import * as h14 from '../functions/bookings/list/index';
import * as h15 from '../functions/bookings/mark-paid/index';
import * as h16 from '../functions/bookings/update-status/index';
import * as h17 from '../functions/bookings/upload-proof/index';
import * as h18 from '../functions/branding/get/index';
import * as h19 from '../functions/content/get/index';
import * as h20 from '../functions/content/update/index';
import * as h21 from '../functions/extensions/confirm/index';
import * as h22 from '../functions/extensions/create/index';
import * as h23 from '../functions/extensions/mark-paid/index';
import * as h24 from '../functions/finance/stats/index';
import * as h25 from '../functions/flats/create/index';
import * as h26 from '../functions/flats/delete/index';
import * as h27 from '../functions/flats/freeup-check/index';
import * as h28 from '../functions/flats/freeup/index';
import * as h29 from '../functions/flats/get/index';
import * as h30 from '../functions/flats/list/index';
import * as h31 from '../functions/flats/update/index';
import * as h32 from '../functions/gallery/delete/index';
import * as h33 from '../functions/gallery/list/index';
import * as h34 from '../functions/gallery/update/index';
import * as h35 from '../functions/gallery/upload/index';
import * as h36 from '../functions/guests/dashboard/index';
import * as h37 from '../functions/guests/login/index';
import * as h38 from '../functions/guests/register/index';
import * as h39 from '../functions/housekeeping/today/index';
import * as h40 from '../functions/housekeeping/update/index';
import * as h41 from '../functions/inquiries/list/index';
import * as h42 from '../functions/inquiries/submit/index';
import * as h43 from '../functions/inquiries/update-status/index';
import * as h44 from '../functions/promo-codes/create/index';
import * as h45 from '../functions/promo-codes/list/index';
import * as h46 from '../functions/promo-codes/validate/index';
import * as h47 from '../functions/scheduler/index';
import * as h48 from '../functions/settings/bank-details/index';
import * as h49 from '../functions/settings/get/index';
import * as h50 from '../functions/settings/social/index';
import * as h51 from '../functions/settings/update/index';
import * as h52 from '../functions/testimonials/list/index';
import * as h53 from '../functions/testimonials/moderate/index';
import * as h54 from '../functions/testimonials/submit/index';
import * as h55 from '../functions/tracking/request-otp/index';
import * as h56 from '../functions/tracking/verify-otp/index';
import * as h57 from '../functions/upload/index';

export interface RouteEntry {
  file: string;
  params: Record<string, string>;
}

/** Handler module (each one exports `handler`) keyed by route-table file path. */
export const HANDLER_MODULES: Record<string, any> = {
  './functions/activity-logs/list/index.ts': h0,
  './functions/admin/create/index.ts': h1,
  './functions/admin/delete/index.ts': h2,
  './functions/admin/list/index.ts': h3,
  './functions/admin/update/index.ts': h4,
  './functions/audit-logs/list/index.ts': h5,
  './functions/auth/login/index.ts': h6,
  './functions/auth/logout/index.ts': h7,
  './functions/auth/me/index.ts': h8,
  './functions/auth/refresh/index.ts': h9,
  './functions/bookings/availability/index.ts': h10,
  './functions/bookings/create/index.ts': h11,
  './functions/bookings/get/index.ts': h12,
  './functions/bookings/invoice/index.ts': h13,
  './functions/bookings/list/index.ts': h14,
  './functions/bookings/mark-paid/index.ts': h15,
  './functions/bookings/update-status/index.ts': h16,
  './functions/bookings/upload-proof/index.ts': h17,
  './functions/branding/get/index.ts': h18,
  './functions/content/get/index.ts': h19,
  './functions/content/update/index.ts': h20,
  './functions/extensions/confirm/index.ts': h21,
  './functions/extensions/create/index.ts': h22,
  './functions/extensions/mark-paid/index.ts': h23,
  './functions/finance/stats/index.ts': h24,
  './functions/flats/create/index.ts': h25,
  './functions/flats/delete/index.ts': h26,
  './functions/flats/freeup-check/index.ts': h27,
  './functions/flats/freeup/index.ts': h28,
  './functions/flats/get/index.ts': h29,
  './functions/flats/list/index.ts': h30,
  './functions/flats/update/index.ts': h31,
  './functions/gallery/delete/index.ts': h32,
  './functions/gallery/list/index.ts': h33,
  './functions/gallery/update/index.ts': h34,
  './functions/gallery/upload/index.ts': h35,
  './functions/guests/dashboard/index.ts': h36,
  './functions/guests/login/index.ts': h37,
  './functions/guests/register/index.ts': h38,
  './functions/housekeeping/today/index.ts': h39,
  './functions/housekeeping/update/index.ts': h40,
  './functions/inquiries/list/index.ts': h41,
  './functions/inquiries/submit/index.ts': h42,
  './functions/inquiries/update-status/index.ts': h43,
  './functions/promo-codes/create/index.ts': h44,
  './functions/promo-codes/list/index.ts': h45,
  './functions/promo-codes/validate/index.ts': h46,
  './functions/scheduler/index.ts': h47,
  './functions/settings/bank-details/index.ts': h48,
  './functions/settings/get/index.ts': h49,
  './functions/settings/social/index.ts': h50,
  './functions/settings/update/index.ts': h51,
  './functions/testimonials/list/index.ts': h52,
  './functions/testimonials/moderate/index.ts': h53,
  './functions/testimonials/submit/index.ts': h54,
  './functions/tracking/request-otp/index.ts': h55,
  './functions/tracking/verify-otp/index.ts': h56,
  './functions/upload/index.ts': h57,
};

/** Same shape as the ROUTES table in local-dev.ts. */
export const ROUTES: Record<string, string> = {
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
  'POST /scheduler': './functions/scheduler/index.ts',
  'POST /upload': './functions/upload/index.ts',
  'GET /finance/stats': './functions/finance/stats/index.ts',
};

/**
 * Matches an incoming request against ROUTES and extracts path parameters.
 * Mirrors `matchRoute` in local-dev.ts, including the `/prod` stage prefix.
 */
export function matchRoute(method: string, url: string): RouteEntry | null {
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
    let matched = true;
    for (let i = 0; i < routeParts.length; i++) {
      if (routeParts[i].startsWith('{') && routeParts[i].endsWith('}')) {
        params[routeParts[i].slice(1, -1)] = pathParts[i];
      } else if (routeParts[i] !== pathParts[i]) {
        matched = false;
        break;
      }
    }
    if (matched) return { file, params };
  }

  return null;
}

export const ROUTE_COUNT = 64;
export const HANDLER_COUNT = 58;
