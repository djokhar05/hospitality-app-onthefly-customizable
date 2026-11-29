# MicFatos — Complete Architecture Guide

## Table of Contents
1. [The Big Picture (Layman)](#1-the-big-picture-layman)
2. [Project Directory Structure](#2-project-directory-structure)
3. [AWS Services Used](#3-aws-services-used)
4. [Infrastructure as Code — CDK](#4-infrastructure-as-code--cdk)
5. [The Four CDK Stacks](#5-the-four-cdk-stacks)
6. [How a Web Request Flows](#6-how-a-web-request-flows)
7. [The Backend — Lambda Functions](#7-the-backend--lambda-functions)
8. [Authentication & Authorization Deep Dive](#8-authentication--authorization-deep-dive)
9. [Images & File Uploads](#9-images--file-uploads)
10. [Database & Redis](#10-database--redis)
11. [Email — Resend](#11-email--resend)
12. [The Admin Panel](#12-the-admin-panel)
13. [The Public Website](#13-the-public-website)
14. [Local Development](#14-local-development)
15. [CI/CD — GitHub Actions](#15-cicd--github-actions)
16. [Secrets & Configuration](#16-secrets--configuration)
17. [DNS & Domains](#17-dns--domains)
18. [Roles & Permissions](#18-roles--permissions)
19. [Key Concepts Glossary](#19-key-concepts-glossary)

---

## 1. The Big Picture (Layman)

Think of MicFatos as three separate "apps" that talk to each other:

```
┌─────────────────────────────────────────────────────────────────┐
│                    THE INTERNET (users)                         │
└──────────────┬──────────────────┬──────────────────┬───────────┘
               │                  │                  │
               ▼                  ▼                  ▼
   yourcompany.com  admin.micfatos...  api.micfatos...
   (Public Website)          (Admin Panel)      (Backend API)
   Static HTML/CSS/JS        React SPA          Lambda Functions
               │                  │                  │
               └──────────────────┴──────────────────┘
                                  │
                         All go through AWS
```

**In plain English:**

- **The public website** is like a brochure — HTML files sitting in a storage bucket (S3), served fast worldwide via CloudFront (AWS's CDN). No server needed.
- **The admin panel** is a React app (also in S3/CloudFront) that lets staff manage bookings, flats, content, etc.
- **The backend API** is a collection of small functions (Lambda) that run only when called — like hiring a worker only when there's work to do, instead of keeping one on salary 24/7.
- **MongoDB** (hosted on MongoDB Atlas, not AWS) stores all the data — bookings, flats, guests, etc.
- **Redis** (hosted on Upstash) is a fast in-memory store used for OTPs, rate limiting, and caching.
- **Resend** is a third-party email service used to send emails.

---

## 2. Project Directory Structure

```
micfatos/
├── .github/
│   └── workflows/
│       └── deploy.yml          ← Automated deployment (CI/CD)
│
├── frontend/
│   ├── website/                ← Public website (plain HTML/CSS/JS)
│   │   ├── index.html
│   │   ├── flat-details.html
│   │   ├── images/             ← Static images (synced to S3)
│   │   ├── css/
│   │   └── js/
│   │       └── app.js     ← Fetches data from the API
│   │
│   └── admin/                  ← Admin panel (React + Vite)
│       ├── src/
│       │   ├── pages/          ← One file per page (Bookings, Flats, etc.)
│       │   ├── lib/
│       │   │   ├── api.ts      ← Axios HTTP client
│       │   │   └── auth.tsx    ← Login state management
│       │   └── App.tsx         ← Router
│       └── .env.development    ← Local env vars
│
└── backend/
    ├── api/                    ← The actual Lambda function code
    │   ├── functions/          ← One folder per API endpoint
    │   │   ├── auth/login/     ← POST /auth/login
    │   │   ├── flats/list/     ← GET /flats
    │   │   ├── bookings/create/← POST /bookings
    │   │   └── upload/         ← POST /upload
    │   ├── lib/                ← Shared utilities
    │   │   ├── auth.ts         ← JWT, bcrypt, roles
    │   │   ├── db.ts           ← MongoDB connection
    │   │   ├── redis.ts        ← Redis connection + helpers
    │   │   ├── email.ts        ← Email sending via Resend
    │   │   ├── responses.ts    ← Standard HTTP response helpers
    │   │   └── validators.ts   ← Zod input validation schemas
    │   ├── local-dev.ts        ← Simulates AWS locally
    │   └── .env                ← Local secrets (never committed)
    │
    └── infrastructure/         ← CDK code — defines all AWS resources
        ├── bin/
        │   └── micfatos.ts     ← Entry point — creates all stacks
        └── stacks/
            ├── CertificateStack.ts  ← SSL certificate
            ├── WebsiteStack.ts      ← S3 + CloudFront
            ├── ApiStack.ts          ← Lambda + API Gateway
            └── NotificationStack.ts ← Scheduled jobs
```

**Key insight:** The `backend/infrastructure/` folder doesn't contain your app code — it contains *instructions* for AWS on what to create. The actual app code is in `backend/api/`.

---

## 3. AWS Services Used

| Service | What it does | Analogy |
|---|---|---|
| **S3** | Stores files (HTML, images, JS) | A hard drive in the cloud |
| **CloudFront** | Delivers files fast worldwide | A network of post offices near every user |
| **Lambda** | Runs your backend code on demand | A contractor hired per job |
| **API Gateway** | Routes HTTP requests to Lambda | A receptionist who directs calls |
| **ACM** | SSL certificates (HTTPS) | The padlock in your browser |
| **SSM Parameter Store** | Stores secrets/config | A secure vault for passwords |
| **IAM** | Controls who can do what | A security badge system |
| **EventBridge** | Runs scheduled tasks (cron jobs) | An alarm clock for Lambda |

**Not on AWS (third-party):**
- **MongoDB Atlas** — database
- **Upstash Redis** — caching, OTPs, rate limiting
- **Resend** — email sending
- **Cloudflare** — DNS (domain name → IP address)

---

## 4. Infrastructure as Code — CDK

**What is CDK?**

Normally to create AWS resources you'd click around in the AWS Console. CDK (Cloud Development Kit) lets you write TypeScript code that *describes* what you want, and AWS creates it automatically.

```
You write TypeScript → CDK converts it to CloudFormation → AWS creates the resources
```

**The entry point** is `backend/infrastructure/bin/micfatos.ts`:

```typescript
const app = new cdk.App();

// Creates SSL certificate in us-east-1 (required for CloudFront)
const certStack = new CertificateStack(app, 'HospitalityCertificateStack', {
  env: { region: 'us-east-1' },
});

// Creates S3 buckets + CloudFront distribution
const websiteStack = new WebsiteStack(app, 'HospitalityWebsiteStack', {
  env: { region: 'eu-west-2' },
});

// Creates Lambda functions + API Gateway
const apiStack = new ApiStack(app, 'HospitalityApiStack', {
  env: { region: 'eu-west-2' },
});

// Creates scheduled Lambda (daily notifications)
new NotificationStack(app, 'HospitalityNotificationStack', { ... });
```

When you run `cdk deploy`, CDK reads this file and creates/updates everything in AWS.

**Why eu-west-2 (London)?** It's the closest AWS region to Lagos, Nigeria — lower latency for your users.

**Why us-east-1 for the certificate?** CloudFront is a global service and AWS requires SSL certificates to be in us-east-1 specifically. This is an AWS limitation, not a choice.

---

## 5. The Four CDK Stacks

A "stack" is a group of related AWS resources deployed together.

### CertificateStack (`stacks/CertificateStack.ts`)
Creates one thing: an SSL/TLS certificate covering:
- `yourcompany.com`
- `www.yourcompany.com`
- `admin.yourcompany.com`
- `api.yourcompany.com`

It stores the certificate ARN (a unique ID) in SSM Parameter Store so the other stacks can reference it.

### WebsiteStack (`stacks/WebsiteStack.ts`)
Creates:
- **S3 bucket** `hospitality-website-851725604758` — stores HTML, CSS, JS, admin SPA
- **S3 bucket** `hospitality-images-851725604758` — stores all images
- **CloudFront distribution** — serves everything via HTTPS with caching
- **OAC** (Origin Access Control) — allows CloudFront to read from S3 privately
- **CloudFront Functions** — small JS scripts that run at the edge to rewrite URLs
- **Security headers** — CSP, HSTS, X-Frame-Options, etc.

### ApiStack (`stacks/ApiStack.ts`)
Creates:
- **~40 Lambda functions** — one per API endpoint
- **API Gateway** — the HTTP router that maps URLs to Lambda functions
- **JWT Authorizer Lambda** — validates tokens before protected endpoints run
- **IAM Role** — gives Lambda permission to access S3, SSM, etc.
- **Custom domain** `api.yourcompany.com`

### NotificationStack (`stacks/NotificationStack.ts`)
Creates:
- **One Lambda function** `micfatos-scheduler` — sends check-in/check-out reminders
- **EventBridge rule** — triggers the Lambda every day at 8 AM UTC


---

## 6. How a Web Request Flows

### A visitor loads the homepage

```
User types yourcompany.com
        │
        ▼
Cloudflare DNS (DNS only, grey cloud)
  Resolves domain → CloudFront IP
        │
        ▼
CloudFront (Edge Location — nearest to user)
  Checks cache → cache HIT → returns index.html instantly
  Cache MISS → fetches from S3 → caches → returns
        │
        ▼
Browser renders index.html
  Loads CSS/JS from /css/ and /js/ (also via CloudFront)
  Loads images from /images/ (also via CloudFront → images bucket)
```

### A visitor submits a booking form

```
Browser (app.js)
  POST https://api.yourcompany.com/prod/bookings
        │
        ▼
Cloudflare DNS → API Gateway (custom domain)
        │
        ▼
API Gateway
  Matches route: POST /bookings
  No authorizer on this route (public endpoint)
  Invokes Lambda: micfatos-bookings-create
        │
        ▼
Lambda (bookings/create/index.ts)
  Validates input with Zod
  Connects to MongoDB Atlas
  Creates booking document
  Sends confirmation email via Resend
  Returns { success: true, data: { bookingRef: "MCF-..." } }
        │
        ▼
API Gateway wraps response → returns to browser
```

### An admin saves a flat (protected endpoint)

```
Admin panel (React)
  PUT https://api.yourcompany.com/prod/flats/abc123
  Header: Authorization: Bearer eyJhbGc...
        │
        ▼
API Gateway
  Matches route: PUT /flats/{id}
  This route HAS an authorizer attached
        │
        ▼
JWT Authorizer Lambda (auth/authorizer/index.ts)
  Extracts Bearer token from Authorization header
  Calls verifyAccessToken(token) — checks JWT signature
  If valid → returns IAM policy: Allow + context { adminId, role, email }
  If invalid → returns IAM policy: Deny → API Gateway returns 403
        │
        ▼ (only if Allow)
Lambda: micfatos-flats-update (flats/update/index.ts)
  Reads event.requestContext.authorizer.role
  Checks hasPermission(role, 'flats:write')
  Updates flat in MongoDB
  Returns updated flat
        │
        ▼
Admin panel receives response, updates UI
```

---

## 7. The Backend — Lambda Functions

### What is a Lambda function?

A Lambda function is a single TypeScript file with one exported `handler` function. AWS runs it when called and shuts it down when done. You pay only for the milliseconds it runs.

Every Lambda in this project follows the same pattern:

```typescript
// backend/api/functions/flats/list/index.ts
export const handler = async (event: any) => {
  try {
    // 1. Check auth (if protected)
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'flats:read')) {
      return forbidden();
    }

    // 2. Parse input
    const params = event.queryStringParameters || {};

    // 3. Do the work
    const db = await getDb();
    const flats = await db.collection('flats').find({}).toArray();

    // 4. Return response
    return success(flats);
  } catch (err: any) {
    return serverError(err.message);
  }
};
```

The `event` object is what API Gateway passes in. It contains:
- `event.httpMethod` — GET, POST, PUT, DELETE
- `event.pathParameters` — e.g. `{ id: "abc123" }` from `/flats/{id}`
- `event.queryStringParameters` — e.g. `{ status: "active" }` from `?status=active`
- `event.body` — the JSON request body (as a string, must be parsed)
- `event.headers` — HTTP headers including Authorization
- `event.requestContext.authorizer` — populated by the JWT authorizer if the route is protected

### The shared `lib/` folder

All Lambda functions share utilities from `backend/api/lib/`:

| File | Purpose |
|---|---|
| `auth.ts` | JWT sign/verify, bcrypt, roles, OTP generation |
| `db.ts` | MongoDB connection (cached singleton) |
| `redis.ts` | Redis connection + rate limiting + OTP storage |
| `email.ts` | Send emails via Resend |
| `responses.ts` | `success()`, `error()`, `forbidden()`, etc. |
| `validators.ts` | Zod schemas for input validation |

### Why cached connections?

Lambda functions can be "warm" (reused) or "cold" (fresh start). On a cold start, connecting to MongoDB takes ~200ms. By caching the connection in a module-level variable, warm invocations reuse the existing connection:

```typescript
// db.ts
let cachedDb: Db | null = null;  // lives as long as the Lambda container is warm

export async function getDb(): Promise<Db> {
  if (cachedDb) return cachedDb;  // reuse on warm start
  // ... connect on cold start
  cachedDb = client.db(DB_NAME);
  return cachedDb;
}
```

### How Lambda gets its environment variables

In `ApiStack.ts`, every Lambda is created with env vars pulled from SSM Parameter Store:

```typescript
const envVars = {
  MONGODB_URI: ssm.StringParameter.valueFromLookup(this, '/hospitality/MONGODB_URI'),
  REDIS_URL: ssm.StringParameter.valueFromLookup(this, '/hospitality/REDIS_URL'),
  RESEND_API_KEY: ssm.StringParameter.valueFromLookup(this, '/hospitality/RESEND_API_KEY'),
  JWT_SECRET: ssm.StringParameter.valueFromLookup(this, '/hospitality/JWT_SECRET'),
  NODE_ENV: 'production',
  // ...
};
```

At deploy time, CDK reads the values from SSM and bakes them into the Lambda's environment. The Lambda code then reads them via `process.env.MONGODB_URI`.

---

## 8. Authentication & Authorization Deep Dive

This is the most complex part. There are two separate auth systems:

1. **Admin auth** — JWT tokens for the admin panel
2. **Guest OTP auth** — one-time codes for guests tracking bookings

### Admin Auth — How it works end to end

#### Step 1: Login

```
Admin enters email + password in admin panel
        │
        ▼
POST /auth/login  (no authorizer — public endpoint)
        │
        ▼
auth/login/index.ts
  1. Rate limit check (20 req/min per IP via Redis)
  2. Find admin in MongoDB by email
  3. bcrypt.compare(password, admin.passwordHash)
  4. If valid:
     - Create accessToken (JWT, expires 15 min)
     - Create refreshToken (JWT, expires 7 days)
     - Store SHA256(refreshToken) in Redis with 7-day TTL
     - Return both tokens + admin info
        │
        ▼
Admin panel (auth.tsx)
  localStorage.setItem('accessToken', ...)
  localStorage.setItem('refreshToken', ...)
  setAdmin(data.admin)  ← React state, triggers re-render
```

#### Step 2: Making authenticated requests

```
Admin panel (api.ts — Axios interceptor)
  Every request automatically adds:
  Authorization: Bearer <accessToken from localStorage>
        │
        ▼
API Gateway
  Sees Authorization header on a protected route
  Calls JWT Authorizer Lambda FIRST
        │
        ▼
auth/authorizer/index.ts
  token = event.authorizationToken.replace('Bearer ', '')
  decoded = jwt.verify(token, JWT_SECRET)
  
  If valid:
    Returns IAM policy: { Effect: "Allow" }
    Attaches context: { adminId, email, role, permissions }
  
  If expired/invalid:
    Returns IAM policy: { Effect: "Deny" }
    API Gateway returns 403 (never reaches your Lambda)
        │
        ▼ (only on Allow)
Your Lambda function
  event.requestContext.authorizer.role  ← "super_admin", "admin", etc.
  event.requestContext.authorizer.adminId ← MongoDB _id
```

#### Step 3: Token refresh

Access tokens expire after 15 minutes. When that happens:

```
Admin makes any API call
  → 401 Unauthorized response
        │
        ▼
api.ts interceptor (response interceptor)
  Catches 401
  Reads refreshToken from localStorage
  POST /auth/refresh { refreshToken }
        │
        ▼
auth/refresh/index.ts
  1. Verify refreshToken signature
  2. Hash it: SHA256(refreshToken)
  3. Check Redis: does this hash exist?
  4. If yes: issue new accessToken, return it
  5. If no (logged out elsewhere): return 401
        │
        ▼
api.ts interceptor
  Saves new accessToken to localStorage
  Retries the original failed request
  User never notices the token expired
```

#### Step 4: Page refresh (staying logged in)

When the admin refreshes the browser:

```
auth.tsx useEffect runs on mount
  Checks localStorage for accessToken
  GET /auth/me (with token)
        │
  If 200: setAdmin(data) — still logged in
  If 401: try POST /auth/refresh
    If refresh works: setAdmin(data) — silently renewed
    If refresh fails: localStorage.clear() — force login
```

### The JWT Token itself

A JWT has three parts separated by dots: `header.payload.signature`

The payload for this project looks like:
```json
{
  "sub": "64f1a2b3c4d5e6f7a8b9c0d1",
  "email": "admin@micfatos.com",
  "name": "Admin User",
  "role": "super_admin",
  "permissions": ["*"],
  "type": "access",
  "iat": 1724400000,
  "exp": 1724400900
}
```

- `sub` — the admin's MongoDB `_id`
- `iat` — issued at (Unix timestamp)
- `exp` — expires at (15 minutes after `iat`)
- The signature is created using `JWT_SECRET` — only your server can create valid tokens

### Guest OTP Auth

Guests don't have passwords. They prove identity via a one-time code sent to their email:

```
Guest enters booking reference on my-tracking.html
        │
        ▼
POST /tracking/request-otp { bookingRef }
        │
        ▼
tracking/request-otp/index.ts
  1. Rate limit: 3 requests per hour per bookingRef
  2. Find booking in MongoDB
  3. generateOtp() → 6-digit number e.g. "847291"
  4. hashOtp(otp) → bcrypt hash (never store plain OTP)
  5. Redis.set("otp:tracking:MCF-...", hash, EX 300)  ← 5 min TTL
  6. Send email with the 6 digits via Resend
  7. Return { message: "OTP sent" }
        │
        ▼
Guest enters code
POST /tracking/verify-otp { bookingRef, otp }
        │
        ▼
tracking/verify-otp/index.ts
  1. Get hash from Redis
  2. bcrypt.compare(otp, hash)
  3. If match: return booking details
  4. If wrong: increment attempt counter, max 5 attempts
```

---

## 9. Images & File Uploads

There are two types of images:

### Static website images
These are the design images — hero backgrounds, logos, banners. They live in `frontend/website/images/` and are synced to S3 during deployment.

**Path in S3:** `hero-bg.jpg` (root of images bucket)
**URL:** `https://yourcompany.com/images/hero-bg.jpg`

### Uploaded flat/gallery images
These are photos uploaded by admins via the admin panel.

**Path in S3:** `prod/uploads/{uuid}.jpg`
**URL:** `https://yourcompany.com/images/prod/uploads/{uuid}.jpg`

### How the upload flow works

```
Admin selects image file in admin panel
        │
        ▼
POST /upload { fileName: "photo.jpg", contentType: "image/jpeg" }
  (with Authorization header)
        │
        ▼
upload/index.ts
  1. Check auth: hasPermission(role, 'gallery:write')
  2. Generate unique key: "prod/uploads/{uuid}.jpg"
  3. Create S3 PutObject command for that key
  4. getSignedUrl(command, { expiresIn: 300 })
     → Returns a temporary URL that allows one PUT request
  5. Return { presignedUrl, publicUrl }
        │
        ▼
Admin panel
  PUT presignedUrl  ← uploads file DIRECTLY to S3
  (bypasses your API entirely — goes straight to S3)
        │
        ▼
S3 receives the file at prod/uploads/{uuid}.jpg
        │
        ▼
Admin panel saves publicUrl to the flat/gallery record
  PUT /flats/{id} { imageUrl: "https://micfatos.../images/prod/uploads/{uuid}.jpg" }
```

### Why presigned URLs?

Instead of uploading through your Lambda (which has a 6MB payload limit and costs money per invocation), the browser uploads directly to S3. Your Lambda just generates a temporary permission slip (the presigned URL).

### How CloudFront serves images

The CloudFront distribution has a special behavior for `/images/*`:

```
Request: GET /images/prod/uploads/abc.jpg
        │
        ▼
CloudFront: matches /images/* behavior
  → Origin: micfatos-images bucket
  → CloudFront Function runs: strips /images prefix
    /images/prod/uploads/abc.jpg → /prod/uploads/abc.jpg
        │
        ▼
S3 receives request for key: prod/uploads/abc.jpg ✓
```

The CloudFront Function (`hospitality-images-rewrite`) does this:
```javascript
function handler(event) {
  var request = event.request;
  request.uri = request.uri.substring(7); // removes "/images"
  return request;
}
```

### S3 bucket security

Both S3 buckets have `blockPublicAccess: BLOCK_ALL` — they are completely private. Only CloudFront can read from them, enforced by OAC (Origin Access Control):

```
CloudFront → signs request with SigV4 → S3 checks signature
S3 bucket policy: only allow requests from this specific CloudFront distribution
```

If you try to access `https://hospitality-images-851725604758.s3.eu-west-2.amazonaws.com/hero-bg.jpg` directly — you get 403. You must go through CloudFront.


---

## 10. Database & Redis

### MongoDB (Atlas)

MongoDB is a NoSQL database — instead of tables and rows, it has collections and documents. Documents are JSON objects.

**Collections in this project:**

| Collection | What's stored |
|---|---|
| `admins` | Admin users (email, passwordHash, role) |
| `flats` | Apartment listings |
| `bookings` | Guest bookings |
| `guests` | Guest accounts |
| `gallery` | Gallery image records |
| `testimonials` | Guest reviews |
| `inquiries` | Contact form submissions |
| `content` | Editable website content |
| `settings` | App settings + email templates |
| `promo_codes` | Discount codes |
| `activity_logs` | What happened (90-day TTL) |
| `audit_logs` | Who did what (permanent) |

**Connection:** The URI is stored in SSM as `/hospitality/MONGODB_URI`. It looks like:
`mongodb+srv://user:password@cluster.mongodb.net/micfatos`

**Why not AWS RDS?** MongoDB Atlas is simpler to set up, has a generous free tier, and works well with the document-based data model (flats have variable fields, bookings have nested guest objects, etc.).

### Redis (Upstash)

Redis is an in-memory key-value store. It's used for things that need to be fast and temporary:

| Key pattern | What it stores | TTL |
|---|---|---|
| `otp:tracking:{bookingRef}` | Hashed OTP | 5 min |
| `otp:tracking:{ref}:attempts` | Wrong attempt count | 5 min |
| `otp:approval:{ref}:{action}:{device}` | Approved device | 1 hour |
| `refresh:{tokenHash}` | Admin ID (refresh token validation) | 7 days |
| `ratelimit:{key}:{window}` | Request count | 1 hour |
| `bookinglock:{flatId}:{dates}` | Booking lock (prevent double-booking) | 30 min |
| `cache:{key}` | Cached API responses | 5 min |

**Why Upstash?** It's serverless Redis — you pay per request, no idle cost. Perfect for Lambda which has unpredictable traffic.

---

## 11. Email — Resend

Resend is a developer-focused email API. The project uses it to send:
- OTP codes for booking tracking
- Booking confirmation emails
- Check-in/check-out reminders (via scheduler)

**How it works:**

```typescript
// lib/email.ts
const res = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${RESEND_API_KEY}` },
  body: JSON.stringify({
    from: 'Your Company <noreply@yourcompany.com>',
    to: ['guest@example.com'],
    subject: 'Your Verification Code',
    html: '<h1>Your code is 847291</h1>',
  }),
});
```

**The `NODE_ENV` bug we fixed:** The email helper had this check:
```typescript
const isLocalDev = process.env.NODE_ENV !== 'production';
if (isLocalDev) return; // skip sending
```
On Lambda, `NODE_ENV` was never set, so it defaulted to `undefined !== 'production'` = `true` = skip. Fixed by adding `NODE_ENV: 'production'` to the Lambda env vars in `ApiStack.ts`.

**Email templates** are stored in MongoDB (`settings` collection, key `email_template_{name}`). Admins can edit them in the Settings page. If no template exists, the code falls back to hardcoded HTML.

---

## 12. The Admin Panel

The admin panel is a React SPA (Single Page Application) built with Vite.

**Tech stack:** React + TypeScript + Vite + Axios

**How it's served:**
- Built to static files: `npm run build` → `dist/` folder
- Uploaded to S3 at path `admin/` in the website bucket
- Accessed at `admin.yourcompany.com`

**The subdomain trick:** CloudFront has a Function (`micfatos-admin-rewrite`) that runs on every request. When the host is `admin.yourcompany.com`, it rewrites the URI:
```javascript
// /dashboard → /admin/index.html  (SPA — React Router handles routing)
// /admin/static/js/main.js → /admin/static/js/main.js  (actual file)
```

This means the admin SPA and the public website share the same S3 bucket and CloudFront distribution, just at different paths.

**Key files:**

`frontend/admin/src/lib/api.ts` — The Axios instance. Every API call goes through this. It:
1. Automatically attaches `Authorization: Bearer <token>` to every request
2. Shows a loading overlay while requests are in flight
3. On 401 responses, automatically tries to refresh the token and retry

`frontend/admin/src/lib/auth.tsx` — React Context for auth state. Provides `admin`, `loading`, `login()`, `logout()` to all components. On mount, it checks if you're still logged in by calling `/auth/me`.

`frontend/admin/src/App.tsx` — The router. Protected routes check `useAuth().admin` — if null, redirect to `/login`.

**Environment variables for the admin panel:**

In development (`.env.development`):
```
VITE_API_URL=http://localhost:3000/prod
```

In production (set as GitHub secret, injected at build time):
```
VITE_API_URL=https://api.yourcompany.com/prod
```

Vite bakes these into the built JS bundle at compile time — they are not secret.

---

## 13. The Public Website

The public website is plain HTML/CSS/JS — no framework, no build step.

**How it fetches data:** `frontend/website/js/app.js` makes jQuery AJAX calls to the API:

```javascript
// app.js
$.getJSON(`${API_URL}/flats`, function(response) {
  response.data.forEach(flat => {
    // render flat card HTML
  });
});
```

**Image paths in HTML:** Images are referenced as `/images/hero-bg.jpg`. CloudFront serves these from the images bucket (after the rewrite function strips `/images`).

**Deployment:** The website files are synced directly to S3 with `aws s3 sync`. No build step needed.

---

## 14. Local Development

Running the project locally without AWS is handled by `backend/api/local-dev.ts`.

### What it does

It's a plain Node.js HTTP server that:
1. Reads your `.env` file for secrets
2. Has a route table mapping `METHOD /path` → `./functions/xxx/index.ts`
3. For each request, builds a fake API Gateway `event` object
4. Imports and calls the Lambda `handler` directly
5. Returns the response

```
Browser/Admin panel
  → http://localhost:3000/prod/flats
        │
        ▼
local-dev.ts HTTP server
  Matches route: GET /flats → ./functions/flats/list/index.ts
  Builds fake event: { httpMethod: 'GET', path: '/flats', ... }
  Calls handler(event)
  Returns response
```

### Auth simulation in local dev

On AWS, the JWT Authorizer Lambda runs separately and populates `event.requestContext.authorizer`. Locally, `local-dev.ts` simulates this by decoding the JWT manually:

```typescript
// local-dev.ts
const token = authHeader.replace('Bearer ', '');
const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
authorizer.adminId = payload.sub;
authorizer.email = payload.email;
authorizer.role = payload.role;
```

Note: this just decodes (base64) — it does NOT verify the signature. That's fine for local dev but would be a security hole in production. On AWS, the real authorizer verifies the signature with `jwt.verify()`.

### File uploads locally

On AWS, uploads go directly to S3 via presigned URLs. Locally, there's no S3, so `local-dev.ts` handles it differently:

- `PUT /upload-local/{key}` — saves the file to `backend/api/uploads/` on disk
- `GET /uploads/{key}` — serves the file from disk

The upload Lambda detects it's running locally via `!process.env.AWS_EXECUTION_ENV` and returns a local URL instead of a presigned S3 URL.

### Setting up local dev

1. Copy `backend/api/.env.example` to `backend/api/.env`
2. Fill in `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET` (can use same values as prod from SSM)
3. Run: `cd backend/api && npx tsx local-dev.ts`
4. In admin panel: `VITE_API_URL=http://localhost:3000/prod npm run dev`

---

## 15. CI/CD — GitHub Actions

Every `git push` to `main` triggers `.github/workflows/deploy.yml`.

### How it decides what to deploy

`dorny/paths-filter` checks which files changed:

```yaml
filters:
  website:
    - 'frontend/website/**'   # any file in the website folder
  admin:
    - 'frontend/admin/**'     # any file in the admin folder
  backend:
    - 'backend/**'            # any file in the backend folder
```

Only the affected jobs run. If you only change a CSS file, only the website job runs — not the backend.

### The three deploy jobs

**deploy-website:**
1. `aws s3 sync frontend/website/ s3://hospitality-website-...` (excludes `admin/*`)
2. `aws s3 sync frontend/website/images/ s3://hospitality-images-.../images/` (static images)
3. CloudFront invalidation: `/images/*`, `/*.html`, `/css/*`, `/js/*`

**deploy-admin:**
1. `npm ci` — install dependencies
2. `npm run build` — Vite builds React app to `dist/`
3. `aws s3 sync dist/ s3://hospitality-website-.../admin/`
4. CloudFront invalidation: `/admin/*`

**deploy-backend:**
1. `npm ci` — install CDK dependencies
2. `cdk bootstrap` — ensures CDK infrastructure exists in the account
3. `cdk deploy --all` — deploys all four stacks

### AWS credentials in GitHub Actions

The workflow uses OIDC (OpenID Connect) — GitHub proves its identity to AWS without storing long-lived credentials:

```yaml
- uses: aws-actions/configure-aws-credentials@v4
  with:
    role-to-assume: ${{ secrets.AWS_ROLE_ARN }}
    aws-region: eu-west-2
```

GitHub gets a temporary token from AWS IAM that expires after the job finishes. The `AWS_ROLE_ARN` is an IAM Role that trusts GitHub Actions.

---

## 16. Secrets & Configuration

### SSM Parameter Store

All secrets are stored in AWS SSM Parameter Store under `/hospitality/`:

| Parameter | What it is |
|---|---|
| `/hospitality/MONGODB_URI` | MongoDB Atlas connection string |
| `/hospitality/REDIS_URL` | Upstash Redis URL |
| `/hospitality/RESEND_API_KEY` | Resend API key |
| `/hospitality/JWT_SECRET` | Secret for signing access tokens |
| `/hospitality/JWT_REFRESH_SECRET` | Secret for signing refresh tokens |
| `/hospitality/WEBSITE_URL` | `https://yourcompany.com` |
| `/hospitality/ADMIN_URL` | `https://admin.yourcompany.com` |
| `/hospitality/EMAIL_FROM` | `Your Company <noreply@...>` |
| `/hospitality/ACM_CERT_ARN` | SSL certificate ARN |

At CDK deploy time, these values are read and injected into Lambda environment variables. The Lambda code reads them via `process.env.MONGODB_URI` etc.

### GitHub Secrets

Used by the deploy workflow:

| Secret | What it is |
|---|---|
| `AWS_ROLE_ARN` | IAM role for GitHub Actions to assume |
| `AWS_ACCOUNT_ID` | `851725604758` |
| `AWS_REGION` | `eu-west-2` |
| `DOMAIN_NAME` | `yourcompany.com` |
| `VITE_API_URL` | `https://api.yourcompany.com/prod` |

### Local `.env` file

`backend/api/.env` (never committed — in `.gitignore`):
```
MONGODB_URI=mongodb+srv://...
REDIS_URL=rediss://...
JWT_SECRET=...
JWT_REFRESH_SECRET=...
RESEND_API_KEY=re_...
NODE_ENV=development
ALLOW_ANY_OTP=true
```

`ALLOW_ANY_OTP=true` means in local dev, any 6-digit code works for OTP verification — you don't need to actually receive an email.

---

## 17. DNS & Domains

DNS is managed by Cloudflare (not AWS Route 53).

**Records (all set to DNS only — grey cloud, not proxied):**

| Record | Type | Points to |
|---|---|---|
| `yourcompany.com` | A/CNAME | CloudFront domain |
| `www.yourcompany.com` | CNAME | CloudFront domain |
| `admin.yourcompany.com` | CNAME | CloudFront domain |
| `api.yourcompany.com` | CNAME | API Gateway domain |

**Why "DNS only" (grey cloud)?** When Cloudflare proxies traffic (orange cloud), it intercepts requests and adds its own layer. This conflicts with CloudFront's SSL certificate validation and OAC signing. With DNS only, Cloudflare just translates the domain name to an IP — CloudFront handles everything else.

**The certificate flow:**
1. ACM issues a certificate for `*.yourcompany.com`
2. To prove you own the domain, ACM gives you a CNAME record to add to Cloudflare DNS
3. Once added, ACM validates and issues the cert
4. CloudFront uses this cert to serve HTTPS

---

## 18. Roles & Permissions

The admin panel has 6 roles defined in `backend/api/lib/auth.ts`:

| Role | What they can do |
|---|---|
| `super_admin` | Everything (`*` wildcard) |
| `admin` | Everything except managing other admins' roles |
| `manager` | Bookings, flats, content, settings, promo codes |
| `content_editor` | Gallery, content, testimonials (read-only bookings) |
| `housekeeper` | View bookings, update housekeeping status |
| `viewer` | Read-only access to most things |

**How permission checks work:**

```typescript
// In any Lambda function:
const auth = event.requestContext.authorizer;
if (!hasPermission(auth.role, 'flats:write')) {
  return forbidden();
}
```

```typescript
// lib/auth.ts
export function hasPermission(role: string, required: string): boolean {
  const permissions = ROLE_PERMISSIONS[role] || [];
  if (permissions.includes('*')) return true;           // super_admin
  if (permissions.includes(required)) return true;      // exact match
  const [resource] = required.split(':');
  if (permissions.includes(`${resource}:*`)) return true; // wildcard
  return false;
}
```

The role comes from the JWT token, which was set when the admin logged in. The JWT Authorizer Lambda extracts it and passes it to your function via `event.requestContext.authorizer.role`.

---

## 19. Key Concepts Glossary

**S3 (Simple Storage Service)** — AWS's file storage. Like Dropbox but for developers. Files are called "objects", folders are called "prefixes" (they don't really exist — `images/hero.jpg` is just a key with a slash in it).

**CloudFront** — AWS's CDN (Content Delivery Network). Has ~450 edge locations worldwide. When a user in Lagos requests your site, CloudFront serves it from the nearest edge location — not from London (eu-west-2) where your S3 bucket lives.

**Lambda** — Serverless compute. You upload code, AWS runs it when triggered. No servers to manage. Scales automatically from 0 to thousands of concurrent executions.

**API Gateway** — The front door to your Lambda functions. Maps HTTP routes (`GET /flats`) to Lambda functions. Handles SSL, throttling, CORS preflight, and authorization.

**OAC (Origin Access Control)** — A mechanism that lets CloudFront sign its requests to S3 using AWS SigV4. S3 only accepts requests from your specific CloudFront distribution. Replaced the older OAI (Origin Access Identity).

**JWT (JSON Web Token)** — A signed token that proves identity. Three base64-encoded parts: header, payload, signature. The signature is created with a secret key — only your server can create valid tokens, but anyone can read the payload (don't put secrets in it).

**CDK (Cloud Development Kit)** — Write TypeScript to define AWS infrastructure. CDK converts it to CloudFormation (AWS's native infrastructure format) and deploys it.

**CloudFormation** — AWS's infrastructure-as-code service. CDK generates CloudFormation templates. You rarely interact with it directly.

**SSM Parameter Store** — AWS's secret/config storage. Hierarchical key-value store. Free for standard parameters. Secrets are encrypted at rest.

**IAM (Identity and Access Management)** — AWS's permission system. Every AWS resource has an identity, and IAM controls what each identity can do. Lambda functions have an IAM Role that grants them permission to call other AWS services.

**OIDC (OpenID Connect)** — A protocol for federated identity. GitHub Actions uses it to get temporary AWS credentials without storing long-lived access keys.

**Presigned URL** — A temporary URL that grants permission to perform one specific S3 operation (e.g., PUT a file). Expires after a set time. The browser uses it to upload directly to S3.

**CloudFront Function** — Tiny JavaScript that runs at CloudFront edge locations on every request. Used here to rewrite URLs before they hit S3. Faster and cheaper than Lambda@Edge.

**Cold start** — When Lambda hasn't been invoked recently, AWS needs to spin up a new container, load your code, and initialize connections. Takes ~500ms-2s. Subsequent invocations on the same container are "warm" and much faster (~10-50ms).

**EventBridge** — AWS's event bus and scheduler. Used here to trigger the scheduler Lambda every day at 8 AM.

**CORS (Cross-Origin Resource Sharing)** — Browser security policy. When `admin.yourcompany.com` calls `api.yourcompany.com`, the browser checks if the API allows it. The API returns `Access-Control-Allow-Origin: *` headers to permit this.

---

## Flow Diagrams Summary

### Complete request lifecycle for a protected admin API call:

```
Admin Panel (React)
  │  localStorage: accessToken, refreshToken
  │  api.ts interceptor adds: Authorization: Bearer <token>
  ▼
Cloudflare DNS (grey cloud)
  │  api.yourcompany.com → API Gateway IP
  ▼
API Gateway (REST API, eu-west-2)
  │  Route: PUT /flats/{id}
  │  Has authorizer attached
  ▼
JWT Authorizer Lambda (micfatos-auth-authorizer)
  │  Verifies JWT signature with JWT_SECRET
  │  Returns: Allow + { adminId, role, email }
  ▼
Lambda: micfatos-flats-update
  │  event.requestContext.authorizer.role = "admin"
  │  hasPermission("admin", "flats:write") = true
  │  getDb() → MongoDB Atlas (cached connection)
  │  db.collection('flats').updateOne(...)
  │  return success(updatedFlat)
  ▼
API Gateway
  │  Wraps Lambda response as HTTP response
  ▼
Admin Panel
  │  Axios receives { success: true, data: {...} }
  │  Updates React state → re-renders UI
```

### Complete image serving lifecycle:

```
Browser requests: /images/prod/uploads/abc.jpg
  ▼
Cloudflare DNS → CloudFront IP
  ▼
CloudFront (edge location)
  │  Matches behavior: /images/*
  │  Runs CloudFront Function: hospitality-images-rewrite
  │    /images/prod/uploads/abc.jpg → /prod/uploads/abc.jpg
  │  Checks cache → MISS
  ▼
S3: hospitality-images-851725604758
  │  CloudFront signs request with OAC (SigV4)
  │  S3 verifies: request from correct CloudFront distribution?
  │  Returns: prod/uploads/abc.jpg (3.8MB JPEG)
  ▼
CloudFront caches the image
  ▼
Browser receives image
```

### Deployment lifecycle:

```
git push origin main
  ▼
GitHub Actions: deploy.yml
  │  dorny/paths-filter checks what changed
  ▼
  ├── frontend/website/** changed?
  │     aws s3 sync → S3 website bucket
  │     CloudFront invalidation
  │
  ├── frontend/admin/** changed?
  │     npm run build (Vite)
  │     aws s3 sync dist/ → S3 website bucket /admin/
  │     CloudFront invalidation
  │
  └── backend/** changed?
        cdk deploy --all
          ├── Reads SSM parameters
          ├── Bundles Lambda TypeScript → JS (esbuild)
          ├── Uploads Lambda zip to S3
          ├── Updates Lambda function code
          ├── Updates API Gateway routes
          ├── Updates CloudFront distribution
          └── Updates CloudFront Functions
```
