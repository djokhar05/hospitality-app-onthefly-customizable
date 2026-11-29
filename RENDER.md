# Deploying MicFatos to Render (dev environment)

> **Why Render beats Vercel here:** Render runs a real long-lived Node process.
> `backend/api/local-dev.ts` already emulates API Gateway for local development,
> so it *is* the API server. No serverless adapter, no route registry, no
> per-endpoint rewrite rules — the API just runs.

---

## What changed in the repo for Render

| File | Change |
|---|---|
| `backend/api/local-dev.ts` | `PORT` now read from `process.env.PORT` (Render injects one); added `GET /health` + `/healthz` for the health probe |
| `frontend/website/js/app.js` | `VERCEL_DEV_API` → `DEV_API_BASE`, now also matches `*.onrender.com` |
| `render.yaml` | Blueprint: three services from one repo via `rootDir` |

Everything else from the Vercel attempt (`backend/api/api/[...route].ts`,
`backend/api/vercel/routes.generated.ts`, `backend/api/scripts/generate-routes.mjs`,
the three `vercel.json` files, `VERCEL.md`) is now **unused**. It is harmless and
can be deleted whenever:

```bash
rm -rf backend/api/api backend/api/vercel backend/api/scripts/generate-routes.mjs \
       backend/api/vercel.json backend/api/.vercelignore \
       frontend/admin/vercel.json frontend/website/vercel.json VERCEL.md
```

(Keep `backend/api/scripts/` — that's where `generate-routes.mjs` lives; remove
just that one file if the directory becomes empty.)

---

## Free tier reality check

| Limit | Consequence |
|---|---|
| **Spins down after 15 min idle** | First request afterwards takes **~30–60 s**. Fine for a dev box, annoying for demos |
| **750 instance hours/month** | Enough for one always-on service; idle spin-down actually helps |
| **Ephemeral disk** | Anything written to `uploads/` is lost on redeploy/restart → set `AWS_EXECUTION_ENV` so uploads go to S3 |
| **No persistent disks on free** | Same reason as above |
| **No SSH / shell** | Debug via logs in the dashboard |
| **Static sites are free** | No spin-down, served over a CDN |
| **No credit card** | Free web services + 2 static sites cost $0 |

---

## Step 1 — Branch (keeps production untouched)

`deploy.yml` only fires on pushes to **`main`**. You already have a
**`development`** branch holding the earlier work — keep using it:

```bash
cd /Users/djokhar/Documents/Projects/micfatos
git checkout development
git add -A
git commit -m "Render dev environment: PORT/health support, blueprint, docs"
git push
```

GitHub → Actions should show **no new run**.

---

## Step 2 — A Redis instance for dev only (required)

**Do not reuse the production Redis.** `lib/redis.ts` has no environment
namespace:

```ts
`ratelimit:${key}:${...}`                            // same key in every env
checkRateLimit(`auth:login:email:${email}`, 5, 60)   // 5 tries/min
```

Logging into the dev admin 5× in a minute would lock out the **production**
admin for that email. Pick one:

- **Upstash** (recommended, external) — [console.upstash.com](https://console.upstash.com) → Create Database → copy `rediss://…`
- **Render Key Value** — Dashboard → New → Key Value → free plan, same region as the API. Free instances are **in-memory only** (data lost on restart — acceptable for rate limits/OTP) and you can only have **one per workspace**.

---

## Step 3 — Atlas network access

Render's egress IPs are dynamic. MongoDB Atlas → **Network Access** → Add IP
Address → `0.0.0.0/0`. (Or use Render's published outbound IP ranges on a paid
plan.)

---

## Step 4 — Create the services

### Option A — Blueprint (one click, recommended)

1. [dashboard.render.com/blueprints](https://dashboard.render.com/blueprints) → **New Blueprint Instance**
2. Connect `Djeff-Source/micfatos`
3. **Branch:** `development`
4. Render parses `render.yaml` and shows 3 services + the secrets it needs
5. Fill in the `sync: false` values (see Step 5) → **Apply**

### Option B — Manually create 3 services

| # | Type | Name | Root Directory | Build | Start / Publish |
|---|---|---|---|---|---|
| 1 | **Web Service** (Node) | `hospitality-api-dev` | `backend/api` | `npm ci --include=dev` | `npx tsx local-dev.ts` |
| 2 | **Static Site** | `hospitality-admin-dev` | `frontend/admin` | `npm ci && npm run build` | publish `dist` |
| 3 | **Static Site** | `hospitality-website-dev` | `frontend/website` | *(none)* | publish `.` |

For #1 set **Health Check Path** = `/health`.
For #2 add a **Rewrite** rule: source `/*` → destination `/index.html`
(so React Router deep links survive a refresh).
For all three set **Branch** = `development`.

---

## Step 5 — Secrets to enter

Open `backend/api/.env` on your machine and copy the values:

| Key | Where it comes from |
|---|---|
| `MONGODB_URI` | `backend/api/.env` (Atlas URI) |
| `REDIS_URL` | **the new dev Redis from Step 2** |
| `JWT_SECRET` | `backend/api/.env` |
| `JWT_REFRESH_SECRET` | `backend/api/.env` |
| `RESEND_API_KEY` | `backend/api/.env` — optional; emails are skipped while `ALLOW_ANY_OTP=true` |
| `AWS_ACCESS_KEY_ID` | IAM user scoped to `arn:aws:s3:::hospitality-images-*` — optional, needed only for uploads |
| `AWS_SECRET_ACCESS_KEY` | same |

Non-secret values can come straight from `render.yaml`.

⚠️ **`DB_NAME=micfatos-dev` is what stops the dev box writing into production.**
`lib/db.ts` falls back to `micfatos` when it is unset.

---

## Step 6 — Seed the dev database

Run this from your laptop (not Render), because the free service has no shell:

```bash
cd /Users/djokhar/Documents/Projects/hospitality/backend/scripts
MONGODB_URI="<your atlas uri>" node seed.js
```

Creates `admin@yourcompany.com` / `Admin@123456` in the `micfatos-dev` database.

---

### Verifying the URI before pasting it into Render

Test the credential locally first — much faster than a redeploy loop:

```bash
cd /Users/djokhar/Documents/Projects/hospitality/backend/api

MONGODB_URI='mongodb+srv://micfatos-dev:<password>@cluster0.itzx7td.mongodb.net/micfatos-dev' \
node -e "
const { MongoClient } = require('mongodb');
(async () => {
  try {
    const c = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    await c.connect();
    const dbs = (await c.db().admin().listDatabases()).databases.map(d => d.name);
    console.log('✅ AUTH OK — databases visible:', dbs.join(', '));
    await c.close();
  } catch (e) {
    console.error('❌ FAILED:', e.message);
    process.exit(1);
  }
})();
"
```

- `✅ AUTH OK` → the URI is good; paste it into Render and restart the service
- `❌ FAILED: bad auth` → wrong username/password (see the troubleshooting table)
- `❌ FAILED: Server selection timed out` → IP allowlist; add `0.0.0.0/0` in Atlas → Network Access
- `✅` but no `micfatos-dev` in the list → the seed script has not run yet


## Step 7 — Point the website at the API

Render URLs are deterministic: `https://<service-name>.onrender.com`.

Edit `frontend/website/js/app.js` (~line 15):

```js
var DEV_API_BASE = "https://hospitality-api-dev.onrender.com/prod";
```

```bash
git add frontend/website/js/app.js
git commit -m "Point dev website at dev API"
git push
```

It only applies on `*.onrender.com` / `*.vercel.app` hosts, so production
(`yourcompany.com`) still uses the `api.<domain>` detection.

The admin panel needs nothing — `VITE_API_URL` is already set in `render.yaml`.

---

## Step 8 — Verify

```bash
# health probe (what Render calls)
curl -s https://hospitality-api-dev.onrender.com/health
# → {"status":"ok","uptime":123}

# real data through Mongo
curl -s https://hospitality-api-dev.onrender.com/prod/flats | head -c 200
# → {"success":true,"data":[...]}

# CORS preflight
curl -s -o /dev/null -w "%{http_code}\n" -X OPTIONS https://hospitality-api-dev.onrender.com/prod/flats
# → 204

# login
curl -s -X POST https://hospitality-api-dev.onrender.com/prod/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@yourcompany.com","password":"Admin@123456"}'
# → {"success":true,"data":{"accessToken":"eyJ...
```

Then in the browser:

- `https://hospitality-website-dev.onrender.com/flats.html` → flats render
- `https://hospitality-admin-dev.onrender.com` → login → Dashboard loads

The **first** request after 15 minutes idle will hang for ~30–60 s while the
free instance boots. That is expected, not a bug.

---

## Step 9 — Uploads (only if you need them)

Three handlers write files to disk by default, which Render wipes on redeploy.
`render.yaml` already sets `AWS_EXECUTION_ENV`, which switches them to S3 —
you just need the two AWS keys plus bucket CORS:

```json
[
  {
    "AllowedOrigins": [
      "https://hospitality-admin-dev.onrender.com",
      "https://hospitality-website-dev.onrender.com"
    ],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3000
  }
]
```

Uploads land under the `dev/` prefix (`STAGE=dev`), so they never mix with
production images.

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Deploy fails, log says `Missing required env vars: …` then exits | `local-dev.ts` validates `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET` at boot | Add them, then **Manual Deploy → Clear build cache & deploy** |
| `Timed out waiting for port` | Render injected `PORT` was ignored | You're on an old build — confirm the `PORT` change is pushed |
| `/prod/flats` returns 500 `MONGODB_URI … not set` | env var added after the build | Trigger a new deploy; env changes need a restart |
| `/prod/flats` returns `bad auth : Authentication failed` | Atlas rejected the username/password — usually a typo, an un-deleted temp user, or a password with unencoded `@ : / ? #` | Reset the password in Atlas → Database Access to **alphanumerics only**, re-paste `MONGODB_URI`, restart the service. Test with the snippet in §"Verifying the URI" below |
| 500 `Redis connection refused` | Upstash URL wrong / IP not allowed | Re-copy the `rediss://` URL |
| Admin loads but every API call fails | `VITE_API_URL` was set *after* the build | Vite inlines it at build time → redeploy the admin site |
| Admin shows blank page on refresh at `/bookings` | SPA rewrite missing | Add `/*` → `/index.html` |
| First request each morning hangs ~50 s | Free tier spin-down | Expected; keep it warm with a cron ping if it bothers you |

---

## The daily loop

```bash
git checkout development
# ...edit...
git push          # Render rebuilds only services whose rootDir changed
```

Push to `main` only when you intentionally want the AWS production deploy
(`.github/workflows/deploy.yml`).

---

## Service map

| Service | Kind | URL |
|---|---|---|
| `hospitality-api-dev` | Node web service | `https://hospitality-api-dev.onrender.com/prod` |
| `hospitality-admin-dev` | Static site | `https://hospitality-admin-dev.onrender.com` |
| `hospitality-website-dev` | Static site | `https://hospitality-website-dev.onrender.com` |

| Dependency | Prod | Dev |
|---|---|---|
| Database | `micfatos` DB | `micfatos-dev` DB (same cluster is OK) |
| Redis | existing | **must be separate** |
| Emails | Resend live | skipped (`ALLOW_ANY_OTP=true`) |
| OTP | real codes | any 6 digits |
| Uploads | S3 `prod/` | S3 `dev/` |
| Builds | GitHub Actions on `main` | Render on `development` |

