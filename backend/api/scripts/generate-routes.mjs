/**
 * Generates `vercel/routes.generated.ts` from the ROUTES table in `local-dev.ts`.
 *
 * Vercel bundles serverless functions with a static analyser (esbuild), so it
 * cannot follow the runtime `await import(someVariable)` used by local-dev.ts.
 * We therefore emit a file with *static* imports of every handler.
 *
 * `local-dev.ts` stays the single source of truth for routes — run this script
 * whenever you add or rename a route:
 *
 *   npm run gen:routes
 *
 * The output file is committed so Vercel does not need a build step.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const API_ROOT = resolve(__dirname, '..');
const LOCAL_DEV = resolve(API_ROOT, 'local-dev.ts');
const OUT_DIR = resolve(API_ROOT, 'vercel');
const OUT_FILE = resolve(OUT_DIR, 'routes.generated.ts');

// ── Parse the ROUTES table out of local-dev.ts ─────────────────
const source = readFileSync(LOCAL_DEV, 'utf8');
const start = source.indexOf('const ROUTES');
if (start === -1) {
  console.error('❌ Could not find the ROUTES table in local-dev.ts');
  process.exit(1);
}
const end = source.indexOf('\n};', start);
if (end === -1) {
  console.error('❌ Could not find the end of the ROUTES table in local-dev.ts');
  process.exit(1);
}
const block = source.slice(start, end);

const entryRe = /'([A-Z]+)\s+(\/[^']*)'\s*:\s*'([^']+)'/g;
const entries = [];
let match;
while ((match = entryRe.exec(block)) !== null) {
  const entry = { method: match[1], path: match[2], file: match[3] };
  // Skip stale entries whose handler file no longer exists (e.g. the
  // leftover `POST /notifications` route) so the bundle can still build.
  if (!existsSync(resolve(API_ROOT, entry.file))) {
    console.warn(`⚠️  Skipping ${entry.method} ${entry.path} — missing ${entry.file}`);
    continue;
  }
  entries.push(entry);
}

if (entries.length === 0) {
  console.error('❌ Parsed 0 routes — the ROUTES table format probably changed.');
  process.exit(1);
}

// ── Build static imports (one per unique handler file) ─────────
const files = [...new Set(entries.map((e) => e.file))].sort();
const identifier = new Map(files.map((file, i) => [file, `h${i}`]));

const importLines = files
  .map((file) => {
    // Strip the `.ts` extension so both tsc and the Vercel bundler resolve it.
    const target = file.replace(/^\.\//, '../').replace(/\.ts$/, '');
    return `import * as ${identifier.get(file)} from '${target}';`;
  })
  .join('\n');

const moduleLines = files
  .map((file) => `  '${file}': ${identifier.get(file)},`)
  .join('\n');

const routeLines = entries
  .map((e) => `  '${e.method} ${e.path}': '${e.file}',`)
  .join('\n');

const API_DIR = resolve(API_ROOT, 'api');
mkdirSync(API_DIR, { recursive: true });

const routeFiles = [...new Set(entries.map((e) => e.path))];
for (const routePath of routeFiles) {
  const parts = routePath.split('/').filter(Boolean);
  const fileParts = parts.map((part) =>
    part.startsWith('{') && part.endsWith('}')
      ? `[${part.slice(1, -1)}]`
      : part,
  );
  const fileName = fileParts.pop();
  const outputDir = resolve(API_DIR, ...fileParts);
  mkdirSync(outputDir, { recursive: true });

  const adapterPath = resolve(outputDir, `${fileName}.ts`);
  const depth = fileParts.length;
  const importPrefix = `${'../'.repeat(depth)}[...route]`;
  const normalizedParts = parts.map((part) =>
    part.startsWith('{') && part.endsWith('}')
      ? `\${String(req.query?.${part.slice(1, -1)} || '')}`
      : part,
  );
  const apiPath = `/${normalizedParts.join('/')}`;
  const source = `import handler from '${importPrefix.startsWith('../') ? importPrefix : './[...route]'}';

export default async function route(req: any, res: any) {
  req.query = {
    ...(req.query || {}),
    __apiPath: \`${apiPath}\`,
  };
  return handler(req, res);
}
`;
  writeFileSync(adapterPath, source, 'utf8');
}

writeFileSync(
  resolve(API_DIR, 'healthz.ts'),
  `import handler from './[...route]';

export default async function health(req: any, res: any) {
  req.query = { ...(req.query || {}), __apiPath: '/healthz' };
  return handler(req, res);
}
`,
  'utf8',
);

writeFileSync(
  resolve(API_DIR, 'index.ts'),
  `import handler from './[...route]';

export default async function root(req: any, res: any) {
  req.query = { ...(req.query || {}), __apiPath: '/healthz' };
  return handler(req, res);
}
`,
  'utf8',
);

writeFileSync(
  resolve(API_DIR, 'scheduler.ts'),
  `import handler from './[...route]';

export default async function scheduler(req: any, res: any) {
  req.query = { ...(req.query || {}), __apiPath: '/scheduler' };
  return handler(req, res);
}
`,
  'utf8',
);

// ── Emit the file ──────────────────────────────────────────────
const output = `/**
 * ⚠️ AUTO-GENERATED FILE — DO NOT EDIT BY HAND.
 *
 * Produced by \`scripts/generate-routes.mjs\` from the ROUTES table in
 * \`local-dev.ts\`. Regenerate with:
 *
 *   npm run gen:routes
 *
 * It exists because Vercel's bundler needs *static* imports of every handler;
 * local-dev.ts uses a runtime \`import(variable)\` which cannot be bundled.
 */

${importLines}

export interface RouteEntry {
  file: string;
  params: Record<string, string>;
}

/** Handler module (each one exports \`handler\`) keyed by route-table file path. */
export const HANDLER_MODULES: Record<string, any> = {
${moduleLines}
};

/** Same shape as the ROUTES table in local-dev.ts. */
export const ROUTES: Record<string, string> = {
${routeLines}
};

/**
 * Matches an incoming request against ROUTES and extracts path parameters.
 * Mirrors \`matchRoute\` in local-dev.ts, including the \`/prod\` stage prefix.
 */
export function matchRoute(method: string, url: string): RouteEntry | null {
  let cleanPath = url;
  if (cleanPath.startsWith('/prod')) {
    cleanPath = cleanPath.slice(5) || '/';
  }

  const key = \`\${method} \${cleanPath}\`;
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

export const ROUTE_COUNT = ${entries.length};
export const HANDLER_COUNT = ${files.length};
`;

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(OUT_FILE, output, 'utf8');

console.log(
  `✅ Generated ${OUT_FILE}\n   ${entries.length} routes → ${files.length} handler modules`,
);
