# Hospitality Template — Rebranding & Cleanup Plan

## Objective
Transform this MicFatos-forked project into a generic, self-contained hospitality template that:
1. Has zero AWS infrastructure dependencies (runs on Render)
2. Has zero MicFatos references (completely independent)
3. Is fully brandable from the admin panel without rebuilding

## Architecture (After Changes)

```
Render
├── hospitality-api-dev        (Node server — local-dev.ts)
│   └── MongoDB Atlas (new DB, not micfatos)
│   └── Redis (new instance)
│   └── Resend (new API key)
│   └── S3 bucket (new — images only)
├── hospitality-admin-dev      (Static — React SPA)
└── hospitality-website-dev    (Static — HTML/CSS/JS)
```

## Phase 0 — Remove AWS Infrastructure
- Delete `backend/infrastructure/` (entire CDK directory)
- Delete `.github/workflows/deploy.yml`
- Remove all AWS env vars from `.env` files (account IDs, regions, etc.)
- Keep S3 for image uploads only, but with a new bucket name (configurable via env)

## Phase 1 — Scrub MicFatos & Secrets

### 1a. Environment Files (7 files)
| File | Action |
|---|---|
| `.env` | Replace all real secrets with placeholders, remove AWS vars |
| `.env.development` | Same |
| `.env.example` | Same |
| `backend/api/.env` | Same |
| `backend/api/.env.example` | Same |
| `frontend/admin/.env.development` | Same |
| `frontend/admin/.env.example` | Same |

### 1b. Backend Code (~15 files)
| File | Changes |
|---|---|
| `backend/api/package.json` | `name: "hospitality-api"` |
| `backend/api/local-dev.ts` | Default DB_NAME, console banner, comments |
| `backend/api/lib/db.ts` | `DB_NAME` default → `'hospitality'` |
| `backend/api/lib/email.ts` | All defaults (URLs, sender, layout HTML) |
| `backend/scripts/seed.ts` | Admin email, social values, domain |
| `backend/scripts/seed.js` | Same |
| `backend/api/api/[...route].ts` | Comments |
| All function files | Review comments for MicFatos |

### 1c. Frontend Website (~25 files)
| File | Changes |
|---|---|
| All 13 HTML pages | `<title>`, `<meta>`, OG tags, structured data |
| `partials/_header.html` | Logo alt text, branding |
| `partials/_footer.html` | Copyright, email, address, phone |
| `js/micfatos.js` → `js/app.js` | Rename, `window.MicFatos` → `window.App`, remove DEV_API_BASE |
| `js/extension-payment.js` | `MicFatos.*` → `App.*` |
| `js/color-switcher.js` | Same |
| `css/micfatos.css` → `css/app.css` | Rename file, update all HTML refs |
| `sitemap.xml`, `robots.txt` | Replace URLs |

### 1d. Frontend Admin
| File | Changes |
|---|---|
| `src/lib/api.ts` | VITE_API_URL fallback |
| All pages | Review for MicFatos references |

### 1e. Deployment Config
| File | Changes |
|---|---|
| `render.yaml` | Service names, URLs, env vars |

### 1f. Documentation (4 files)
| File | Changes |
|---|---|
| `ARCHITECTURE.md` | Rewrite as generic |
| `MANUAL.md` | Rewrite as generic |
| `RENDER.md` | Rewrite as generic |
| `VERCEL.md` | Rewrite as generic |

### 1g. Images
- Remove `images/micfatos.png`
- Replace `favicon.png`, `logo-lg.png`, `logo-light.png`, `logo.png` with generic placeholders

## Phase 2 — Admin-Configurable Branding

### 2a. New Backend Endpoint: `GET /branding`
- **File:** `backend/api/functions/branding/get/index.ts`
- Returns all branding settings in one unauthenticated call
- Data: site_name, site_logo, site_logo_light, site_favicon, site_description, hero_title, hero_subtitle, hero_image, contact_address, contact_phone, contact_email, contact_whatsapp, social_facebook, social_instagram, footer_copyright, primary_color, secondary_color

### 2b. Extend Settings Collection
- Add new fields to seed script
- Add logo upload handler (S3 with configurable bucket)

### 2c. Dynamic Website Branding
- Add `App.loadBranding()` to `js/app.js`
- On page load: fetch `/branding`, then dynamically update:
  - `<title>` tag
  - Logo `<img src>` attributes
  - Footer contact info (phone, email, address)
  - Hero background images via CSS
  - CSS custom properties for brand colors
  - Copyright text
  - Structured data (JSON-LD)

### 2d. Extend Admin Settings Page
- Logo upload with preview
- Hero image upload with preview
- Color picker for primary/secondary colors
- Hero title/subtitle text fields
- Footer copyright text field

## Execution Order
1. Phase 0 (Remove AWS infra)
2. Phase 1a (Scrub env files — critical: remove real secrets first)
3. Phase 1b-1g (Scrub code, docs, images)
4. Phase 2a-2b (Backend branding endpoint)
5. Phase 2c (Dynamic website JS)
6. Phase 2d (Admin settings UI)