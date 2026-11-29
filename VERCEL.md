# Deploying MicFatos to Vercel (dev environment)

> **Verdict:** yes, it works — but not by "importing the repo" as one project.
> The two frontends deploy as-is; the API needs the adapter that ships in this
> repo (`backend/api/api/[...route].ts`) because the handlers are written for
> API Gateway, not for Express/Vercel.

---

## 1. Why a plain "push to Vercel" does not work

| Thing | Problem on Vercel |
|---|---|
| `backend/api/local-dev.ts` | Calls `http.createServer().listen(3000)` — Vercel has no long-running server |
| Handler loading | Uses `await import(variable)` with `.ts` paths; Vercel's bundler only follows **static** imports |
| `PUT /upload-local/*`, `GET /uploads/*` | Write to local disk. Vercel's filesystem is **read-only** except `/tmp` (ephemeral) |
| `POST /scheduler`, `POST /notifications` | Driven by EventBridge on AWS; on Vercel they are just HTTP endpoints |
| Event shape | Handlers expect `event.httpMethod`, `event.pathParameters`, `event.requestContext.authorizer` |

`backend/api/api/[...route].ts` fixes the first three rows, and
`backend/api/vercel/routes.generated.ts` (generated from `local-dev.ts`) fixes
the static-import problem.

---

## 2. Three Vercel projects (one repo, three Root Directories)

| # | Vercel project | Root Directory | Framework preset |
|---|---|---|---|
| 1 | `hospitality-api-dev` | `backend/api` | Other |
| 2 | `hospitality-admin-dev` | `frontend/admin` | Vite |
| 3 | `hospitality-website-dev` | `frontend/website` | Other |

Deploy the API **first** — you need its URL for the other two.

```
https://hospitality-api-dev.vercel.app/prod   ← API base for everything else
https://hospitality-admin-dev.vercel.app
https://hospitality-website-dev.vercel.app
```

`backend/api/vercel.json` rewrites `/prod/*` → `/api/prod/*`, so the deployed
URL layout matches the existing convention (`.../prod/auth/login`), and no
frontend code changes are required.

---

## 3. Environment variables

### Project 1 — `hospitality-api-dev`

| Key | Value | Notes |
|---|---|---|
| `MONGODB_URI` | **a dev cluster / dev DB**, not prod | ⚠️ see §4 |
| `DB_NAME` | `micfatos-dev` | ⚠️ **critical** — default is `micfatos` (prod) |
| `REDIS_URL` | same as prod, or a separate Upstash DB | `rediss://` recommended |
| `JWT_SECRET` | any long random string | can differ from prod − sessions won't be shared |
| `JWT_REFRESH_SECRET` | any long random string | |
| `RESEND_API_KEY` | optional on dev | omit when `ALLOW_ANY_OTP=true` |
| `EMAIL_FROM` | `Your Company <noreply@yourcompany.com>` | |
| `ADMIN_EMAIL` | `info@yourcompany.com` | |
| `WEBSITE_URL` | `https://hospitality-website-dev.vercel.app` | links inside emails |
| `ADMIN_URL` | `https://hospitality-admin-dev.vercel.app` | |
| `ALLOW_ANY_OTP` | `true` | dev only: any 6-digit OTP passes, real emails skipped |
| `AWS_EXECUTION_ENV` | `AWS_Lambda_nodejs20.x` | ⚠️ **fake value** — flips `IS_LOCAL` off so uploads go to S3 instead of disk |
| `AWS_REGION` | `eu-west-2` | |
| `AWS_ACCOUNT_ID` | `851725604758` | |
| `IMAGES_BUCKET` | `hospitality-images-dev-<id>` or the existing images bucket | bucket needs CORS + `dev/` prefix |
| `CLOUDFRONT_URL` | `https://yourcompany.com` | base for uploaded file URLs |
| `STAGE` | `dev` | keeps dev uploads under `dev/uploads/...` |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | IAM user limited to that bucket | only needed for S3 uploads |

`ALLOW_ANY_OTP=true` alone disables real email sending:
`lib/email.ts` treats `NODE_ENV !== 'production' || ALLOW_ANY_OTP === 'true'` as
local dev and only logs a warning.

### Project 2 — `hospitality-admin-dev`

| Key | Value |
|---|---|
| `VITE_API_URL` | `https://hospitality-api-dev.vercel.app/prod` |

`.env.development` is for `npm run dev` only; Vercel builds in production mode,
so the dashboard variable is what matters.

### Project 3 — `hospitality-website-dev`

No build-time env var. Set the API base in `frontend/website/js/app.js`:

```js
var VERCEL_DEV_API = "https://hospitality-api-dev.vercel.app/prod";
```

It applies only when the hostname ends with `.vercel.app`, so production
(`yourcompany.com`) keeps using the `api.<domain>` auto-detection.
Alternatively, add `<script>window.APP_API = '...'</script>` before
`js/app.js` in each page.

---

## 4. ⚠️ Do not point the dev deployment at production data

`lib/db.ts` defaults `DB_NAME` to `micfatos` when unset. If you reuse the
production `MONGODB_URI` without setting `DB_NAME=micfatos-dev`, your dev
deployment writes to the **live** database. Use a separate database (or
cluster) and set `DB_NAME` explicitly.

Also add Vercel's egress to the MongoDB Atlas IP allowlist: Atlas →
Network Access → `0.0.0.0/0` (Vercel IPs are dynamic on Hobby).


---

## 5. Uploads

Three code paths branch on `IS_LOCAL = !process.env.AWS_EXECUTION_ENV`:

| Endpoint | `AWS_EXECUTION_ENV` unset | `AWS_EXECUTION_ENV` set |
|---|---|---|
| `POST /upload` | returns `PUT /upload-local/{key}` | S3 presigned URL |
| `POST /bookings/upload-proof` | writes to `uploads/proofs` | S3 `PutObject` |
| `POST /extensions/mark-paid` | writes to `uploads/proofs` | S3 `PutObject` |

On Vercel the first column cannot work (read-only FS / no shared disk), so set
`AWS_EXECUTION_ENV` (any non-empty value) to get S3 mode. The adapter returns
`501` with an explanatory message for `/upload-local/*` and `/uploads/*`.

The images bucket needs CORS allowing `PUT` from the admin and website origins:

```json
[
  {
    "AllowedOrigins": [
      "https://hospitality-admin-dev.vercel.app",
      "https://hospitality-website-dev.vercel.app"
    ],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3000
  }
]
```

Prefer an IAM user scoped to `arn:aws:s3:::hospitality-images-*/*` over root keys.
If you would rather not put AWS keys on Vercel, swap S3 for **Vercel Blob**
(`@vercel/blob`) in those three files.

---

## 6. Other limits you will hit

| Limit | Impact | Mitigation |
|---|---|---|
| **4.5 MB** request body | base64 payment proofs (`upload-proof`) fail for images > ~3 MB | compress client-side, or upload direct-to-S3 and send the key |
| Cold starts (~1–3 s) | first request after idle is slow (`mongodb` + `aws-sdk` + `ioredis`) | fine for a dev environment; add a cron ping if it annoys you |
| Mongo connection pool | `maxPoolSize: 1`, cached per instance — each cold start opens a connection | Atlas M0 limit ~500 connections; acceptable at dev traffic |
| `ioredis` TCP | one TCP connection per warm instance | Upstash free tier can throttle under bursts |
| Function duration | Hobby default 10 s, `vercel.json` sets 30 s | long report/email flows may still time out |
| `POST /scheduler` | was EventBridge-driven on AWS | call it manually or via a Vercel Cron Job |

`pdfkit` is listed in `package.json` but unused by any handler (invoices are
HTML), so there are no font-file bundling issues.

---

## 7. Step-by-step

### 7.1 Deploy the API

```bash
# 1. Route registry must be up to date (commit the generated file)
cd backend/api
npm run gen:routes

# 2. Link and deploy
npx vercel link --project hospitality-api-dev
npx vercel env add MONGODB_URI production    # repeat for every key in §3
npx vercel --prod
```

Verify:

```bash
curl -s https://hospitality-api-dev.vercel.app/prod/flats | head -c 300

curl -s -X POST https://hospitality-api-dev.vercel.app/prod/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@yourcompany.com","password":"Admin@123456"}'
```

Seed the dev database once (from your machine, not from Vercel):

```bash
cd backend/scripts
MONGODB_URI="<dev uri>" node seed.js
```

### 7.2 Deploy the admin panel

```bash
cd frontend/admin
npx vercel link --project hospitality-admin-dev
npx vercel env add VITE_API_URL production   # https://hospitality-api-dev.vercel.app/prod
npx vercel --prod
```

### 7.3 Deploy the website

```bash
# set VERCEL_DEV_API in frontend/website/js/app.js first
cd frontend/website
npx vercel link --project hospitality-website-dev
npx vercel --prod
```

### 7.4 Or do it from the Vercel dashboard

Import the repo three times and set **Root Directory** per project
(Settings → General → Root Directory). The `vercel.json` in each directory
already provides the framework/build/output configuration.

---

## 8. What still will not work

- **Scheduled jobs** — `scheduler` (check-in/check-out reminders) ran on
  EventBridge. Use a Vercel Cron Job hitting `POST /prod/scheduler` with a
  shared secret header, or keep it on AWS.
- **AWS Lambda authorizer** — replaced by JWT decoding in the adapter. Fine for
  dev; the AWS deployment still uses the real authorizer.
- **Local upload endpoints** — deliberately return `501`.
- **`ALLOW_ANY_OTP=true`** — means OTP flows are not really being tested. Unset
  it and set `RESEND_API_KEY` if you want real OTP emails on the dev
  environment.

---

## 9. Keeping the AWS deploys working

Nothing here touches the CDK path:

- `backend/api/api/**` and `backend/api/vercel/**` sit outside the CDK bundling
  roots (`functions/`, `lib/`) and outside `tsconfig.json`'s `include`.
- `npm run build` (`tsc`) still compiles only `functions/**` and `lib/**`.
- Vercel never loads `local-dev.ts`, so there is no runtime dependency on `tsx`.

The only shared edits are:

1. `POST /promo-codes/validate` added to the `local-dev.ts` ROUTES table — it
   already existed in `ApiStack` but was missing locally (so it now works on
   both).
2. The `VERCEL_DEV_API` hook in `js/app.js`, a no-op off Vercel.

### Regenerating the route registry

Whenever you add or rename a route in `local-dev.ts`:

```bash
cd backend/api && npm run gen:routes
```

The script warns and skips routes whose handler file is missing — this is how
the stale `POST /notifications` entry (no handler file anywhere in the repo, and
not registered in `ApiStack`) is tolerated instead of breaking the Vercel build.

