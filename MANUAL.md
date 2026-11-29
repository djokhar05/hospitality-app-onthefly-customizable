# Hospitality — Complete Manual for Managing This Project

## Table of Contents

1. [What Are We Building?](#1-what-are-we-building)
2. [Project Structure — Where Everything Lives](#2-project-structure--where-everything-lives)
3. [AWS — What Is It and What Are We Using?](#3-aws--what-is-it-and-what-are-we-using)
4. [The Architecture — How It All Fits Together](#4-the-architecture--how-it-all-fits-together)
5. [How to Deploy Manually (Step by Step)](#5-how-to-deploy-manually-step-by-step)
6. [How to Check What's Deployed on AWS](#6-how-to-check-whats-deployed-on-aws)
7. [How to Debug Problems](#7-how-to-debug-problems)
8. [How to Make Changes (Update Website, API, etc.)](#8-how-to-make-changes)
9. [Common Commands Cheat Sheet](#9-common-commands-cheat-sheet)

---

## 1. What Are We Building?

Hospitality is a **service apartment booking website** with three parts:

| Part               | What It Does                                                                                              | How Users Access It              |
| ------------------ | --------------------------------------------------------------------------------------------------------- | -------------------------------- |
| **Public Website** | Shows flats, gallery, booking form, contact info. Anyone can visit.                                       | `yourcompany.com`       |
| **Admin Panel**    | A private dashboard where staff can manage flats, bookings, guests, settings.                             | `admin.yourcompany.com` |
| **API (Backend)**  | The brain — handles logins, bookings, payments, sends emails. Called by both the website and admin panel. | `api.yourcompany.com`   |

---

## 2. Project Structure — Where Everything Lives

```
/home/djokhar/Documents/Projects/MichFatos/
├── frontend/
│   ├── website/          ← Public website (HTML + CSS + JS)
│   │   ├── index.html    ← Homepage
│   │   ├── flats.html    ← Flats listing page
│   │   ├── booking.html  ← Booking page
│   │   ├── admin/        ← Admin SPA files (built from admin/ below)
│   │   ├── css/          ← Stylesheets
│   │   ├── js/           ← JavaScript files
│   │   └── images/       ← Images
│   └── admin/            ← Admin panel source code (React + TypeScript)
│       └── src/
│           ├── App.tsx
│           ├── pages/     ← Login, Dashboard, Bookings, Flats, etc.
│           └── lib/
│               └── api.ts ← How the admin talks to the API
│
├── backend/
│   ├── api/              ← API source code (TypeScript)
│   │   ├── functions/    ← Lambda functions (one folder per endpoint)
│   │   │   ├── auth/     ← Login, refresh token, logout
│   │   │   ├── flats/    ← CRUD for flats
│   │   │   ├── bookings/ ← Create, list, update bookings
│   │   │   └── ...       ← and more
│   │   └── lib/          ← Shared code (database, auth, email, etc.)
│   ├── infrastructure/   ← AWS setup as code (CDK)
│   │   ├── stacks/       ← Defines AWS resources
│   │   │   ├── WebsiteStack.ts    ← S3 + CloudFront + Route53
│   │   │   ├── ApiStack.ts        ← API Gateway + Lambda
│   │   │   ├── CertificateStack.ts ← SSL certificate
│   │   │   └── NotificationStack.ts ← Scheduled email tasks
│   │   └── bin/          ← CDK app entry point
│   └── scripts/
│       └── seed.js       ← Creates admin account & sample data in MongoDB
│
└── MANUAL.md             ← This file
```

---

## 3. AWS — What Is It and What Are We Using?

**AWS (Amazon Web Services)** is a cloud provider. Instead of renting a single server, you use individual services for specific jobs. We use these:

| AWS Service             | What It Is                                   | What We Use It For                                    |
| ----------------------- | -------------------------------------------- | ----------------------------------------------------- |
| **S3**                  | File storage (like Google Drive for files)   | Stores website HTML/CSS/JS, admin panel files, images |
| **CloudFront**          | CDN — delivers files fast worldwide          | Makes website load quickly; sits in front of S3       |
| **Lambda**              | Serverless code runner — runs code on demand | Runs our API code (login, bookings, flats, etc.)      |
| **API Gateway**         | HTTP endpoint — receives web requests        | Gives our Lambda functions a URL to call              |
| **Route 53**            | DNS — connects domain names to services      | Links `yourcompany.com` to CloudFront        |
| **ACM**                 | SSL/TLS certificates                         | Enables HTTPS (the padlock in browser)                |
| **SSM Parameter Store** | Secret storage                               | Stores passwords, API keys, database URLs             |
| **IAM**                 | Permissions — who can do what                | Controls which services can talk to each other        |
| **CloudFormation**      | Infrastructure as Code                       | Defines all AWS resources in a template file          |
| **EventBridge**         | Scheduler                                    | Runs scheduled tasks (e.g., send check-in emails)     |

### What is IAM and Why All the Roles?

**IAM (Identity and Access Management)** is like a security guard that controls who can access what.

- **IAM Users** — People (like you). You have an IAM user called `jeffrey` that has access keys to run commands.
- **IAM Roles** — Permissions for AWS services. For example:
  - Lambda functions need permission to read from SSM Parameter Store and write to MongoDB
  - CloudFront needs permission to read from S3 buckets
  - Each role only has the minimum permissions needed

**Why so many?** Because AWS follows the "least privilege" principle — each service only gets exactly the permissions it needs, nothing more. This is a security best practice.

---

## 4. The Architecture — How It All Fits Together

```
Visitor's Browser
        │
        ▼
┌─────────────────────────────────────┐
│  CloudFront (CDN)                   │
│  Distribution: E2B9H4MV8JOBT5       │
│  URL: d1t6a34gkk9pm5.cloudfront.net │
│                                     │
│  Domain names:                      │
│  ┌─ yourcompany.com ───────┤──► S3 Bucket: hospitality-website-... (website files)
│  └─ admin.yourcompany.com ─┤──► S3 Bucket: hospitality-website-.../admin/ (admin files)
│                                     │
│  Route53 (DNS) points domains here  │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│  API Gateway (REST API)             │
│  URL: api.yourcompany.com  │
│  Invokes Lambda functions based on  │
│  the URL path (e.g., /auth/login)   │
└─────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────┐
│  Lambda Functions (37 total)        │
│  - Each function does one job       │
│  - Reads config from SSM Parameter  │
│    Store (MongoDB URI, Redis URL,   │
│    Resend API key, JWT secrets)     │
│  - Connects to MongoDB Atlas        │
│  - Connects to Redis (Upstash)      │
│  - Sends emails via Resend          │
└─────────────────────────────────────┘
        │
        ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│  MongoDB     │  │  Redis       │  │  Resend      │
│  Atlas       │  │  (Upstash)   │  │  (Email)     │
│  (Database)  │  │  (Cache)     │  │              │
└──────────────┘  └──────────────┘  └──────────────┘
```

### Flow of a Request (e.g., someone visits the website):

1. Browser goes to `yourcompany.com`
2. DNS (Route 53) says: "That's CloudFront distribution E2B9H4MV8JOBT5"
3. CloudFront checks if it has the file cached. If yes, returns it immediately.
4. If not cached, CloudFront fetches from S3 bucket `hospitality-website-...`
5. Browser gets the HTML and loads the page.

### Flow of an API Request (e.g., admin login):

1. Admin panel sends POST to `api.yourcompany.com/prod/auth/login`
2. API Gateway receives it, forwards to the Lambda function for auth/login
3. Lambda function:
   - Checks rate limit in Redis
   - Reads the email/password from the request
   - Looks up the admin in MongoDB
   - Verifies the password (bcrypt hash comparison)
   - If valid, creates JWT tokens and returns them
   - Logs the login attempt in audit logs

---

## 5. How to Deploy Manually (Step by Step)

### Prerequisites (Already Done For You)

- ✅ AWS CLI installed and configured
- ✅ Domain: `yourcompany.com`
- ✅ MongoDB Atlas cluster (free tier)
- ✅ Redis (Upstash) instance
- ✅ Resend account for emails
- ✅ All SSM parameters set

### Step 1: Set AWS Credentials

Every time you open a new terminal, you need to set these:

```bash
export AWS_ACCESS_KEY_ID=YOUR_AWS_ACCESS_KEY_ID
export AWS_SECRET_ACCESS_KEY=YOUR_AWS_SECRET_ACCESS_KEY
export AWS_REGION=eu-west-2
export AWS_DEFAULT_REGION=eu-west-2
```

**Where to find these:**

- Go to [AWS Console](https://console.aws.amazon.com) → IAM → Users → jeffrey → Security credentials
- Or ask whoever created the user

### Step 2: Deploy the Website (HTML files to S3)

When you update the website files and want to push changes live:

```bash
# 1. Upload updated website files
aws s3 sync frontend/website/ s3://hospitality-website-851725604758/ --delete

# 2. Build and upload the admin panel
cd frontend/admin
npm run build
aws s3 sync dist/ s3://hospitality-website-851725604758/admin/ --delete

# 3. Clear CloudFront cache so changes show immediately
aws cloudfront create-invalidation --distribution-id E2B9H4MV8JOBT5 --paths "/*"
```

### Step 3: Deploy the API (Lambda functions)

When you change the API code:

```bash
cd backend/infrastructure

# Check what will change (dry run)
npx cdk diff

# Deploy everything
npx cdk deploy --all --require-approval never
```

### Step 4: Run the Seed Script (one-time setup)

This creates the admin account and sample data. Only needed if the database is empty:

```bash
# Get the MongoDB URI from AWS
MONGODB_URI=$(aws ssm get-parameter --name /hospitality/MONGODB_URI --with-decryption --query Parameter.Value --output text)

# Run the seed script
cd backend/scripts
NODE_PATH=/home/djokhar/Documents/Projects/MichFatos/backend/api/node_modules MONGODB_URI="$MONGODB_URI" node seed.js
```

---

## 6. How to Check What's Deployed on AWS

### Via the AWS Console (Web Browser)

Go to https://console.aws.amazon.com and sign in.

**To see S3 buckets (your files):**

- Search for "S3" in the top search bar
- Click on a bucket name to see its contents
- `hospitality-website-851725604758` → website files
- `Hospitality-admin-851725604758` → admin panel files (backup)
- `hospitality-images-851725604758` → uploaded images

**To see CloudFront (CDN):**

- Search for "CloudFront"
- Click on the distribution (ID: E2B9H4MV8JOBT5)
- You'll see origins, behaviors, error pages, and cache invalidation history

**To see Lambda functions (API code):**

- Search for "Lambda"
- Filter by "Hospitality-" to see all functions
- Click a function to see its code, logs, and configuration

**To see API Gateway (API endpoints):**

- Search for "API Gateway"
- Click on the REST API (should be named something with Hospitality)
- Click "Stages" → "prod" to see the invoke URL

**To see CloudFormation (all infrastructure):**

- Search for "CloudFormation"
- You'll see stacks: HospitalityApiStack, HospitalityWebsiteStack, HospitalityNotificationStack
- Click a stack → "Resources" to see everything it created
- Click a stack → "Parameters" to see configuration values

**To see SSM Parameter Store (secrets):**

- Search for "Systems Manager"
- Click "Parameter Store" in the left menu
- Look under `/hospitality/` path

**To see CloudWatch Logs (Lambda logs):**

- Search for "CloudWatch"
- Click "Log groups" → search for "/aws/lambda/Hospitality-"
- Click on a function name to see recent logs

### Via Command Line (CLI)

```bash
# List all S3 buckets
aws s3 ls

# List files in a bucket
aws s3 ls s3://hospitality-website-851725604758/

# List Lambda functions
aws lambda list-functions --query 'Functions[*].FunctionName'

# Get Lambda function logs (last 10 minutes)
aws logs filter-log-events --log-group-name /aws/lambda/Hospitality-auth-login --start-time $(date -d '10 minutes ago' +%s%3N) --query 'events[*].message'

# List all SSM parameters
aws ssm get-parameters-by-path --path /Hospitality --recursive

# Get a specific SSM parameter value
aws ssm get-parameter --name /hospitality/MONGODB_URI --with-decryption

# Check CloudFormation stack status
aws cloudformation describe-stacks --stack-name HospitalityWebsiteStack --query 'Stacks[0].StackStatus'

# Check CloudFront distribution status
aws cloudfront get-distribution --id E2B9H4MV8JOBT5 --query 'Distribution.Status'

# Test API endpoint
curl -s https://api.yourcompany.com/prod/flats
```

---

## 7. How to Debug Problems

### Problem: Website shows 404 or wrong content

**Most likely cause:** CloudFront cache is stale. Fix:

```bash
aws cloudfront create-invalidation --distribution-id E2B9H4MV8JOBT5 --paths "/*"
```

### Problem: Admin login fails with "Invalid email or password"

**Check if admin exists in MongoDB:**

1. Go to MongoDB Atlas → Browse Collections → Hospitality.admins
2. If the collection is empty, run the seed script (see Step 4 above)

### Problem: API returns 500 error

**Check Lambda logs:**

```bash
# Find the function name (e.g., for auth/login)
aws logs describe-log-groups --log-group-name-prefix /aws/lambda/Hospitality

# View recent logs for a specific function
aws logs filter-log-events --log-group-name /aws/lambda/Hospitality-auth-login --start-time $(date -d '30 minutes ago' +%s%3N) --query 'events[*].message'
```

### Problem: "Access Denied" when running AWS commands

**Cause:** Your IAM user doesn't have permission for that action, or credentials aren't set.

**Fix:**

```bash
# Verify you're authenticated
aws sts get-caller-identity

# Should return something like:
# {
#     "UserId": "AIDA4MTWNK6LHJ2DMA2MX",
#     "Account": "851725604758",
#     "Arn": "arn:aws:iam::851725604758:user/jeffrey"
# }
```

### Problem: API Gateway returns 403

**Cause:** API Gateway has a custom domain name configured but the base path mapping might be wrong. Or there's a WAF (Web Application Firewall) blocking the request.

### Problem: Images not loading on the website

**Check:**

1. Are the images uploaded to the images bucket?
   ```bash
   aws s3 ls s3://hospitality-images-851725604758/ --recursive
   ```
2. Are the image paths correct in the HTML/API response?
3. Did you clear the CloudFront cache?

### Problem: CloudFormation deployment fails

**Common causes:**

1. **Stack already exists with different template** — Try `cdk deploy --exclusively`
2. **S3 bucket not empty** — CDK can't delete non-empty buckets. Empty it manually first.
3. **Lambda code too large** — The deployment package exceeded the 50MB limit
4. **Missing SSM parameters** — The Lambda functions expect certain parameters to exist

**Fix:** Look at the error message in the terminal. It usually tells you exactly what's wrong.

---

## 8. How to Make Changes

### Change the Public Address

In the admin panel, a super admin can update **Settings → Contact Information → Address** and save the settings. The public website loads this address for its contact details, location map, and address structured data. If no address is set or the branding API cannot be reached, the website shows “Address unavailable” and does not display the map.

### Change Public Contacts

Under **Settings → Contact Information**, a super admin can add or remove phone numbers, emails, and WhatsApp numbers, then save. Use international numbers with a country code for WhatsApp. The website lists the saved contacts on the Contact page and in the footer; the first WhatsApp number is used by the floating button. Existing single-contact settings remain available until replaced by a saved list.

### Change the Website (HTML/CSS/JS)

1. Edit the files in `frontend/website/`
2. Deploy:
   ```bash
   aws s3 sync frontend/website/ s3://hospitality-website-851725604758/ --delete
   aws cloudfront create-invalidation --distribution-id E2B9H4MV8JOBT5 --paths "/*"
   ```

### Change the Admin Panel

1. Edit files in `frontend/admin/src/`
2. Build and deploy:
   ```bash
   cd frontend/admin
   npm run build
   aws s3 sync dist/ s3://hospitality-website-851725604758/admin/ --delete
   aws cloudfront create-invalidation --distribution-id E2B9H4MV8JOBT5 --paths "/*"
   ```

### Change the API (Lambda Functions)

1. Edit the function code in `backend/api/functions/` or `backend/api/lib/`
2. The infrastructure code in `backend/infrastructure/functions/` copies the API code into each Lambda function
3. Deploy the API stack:
   ```bash
   cd backend/infrastructure
   npx cdk deploy HospitalityApiStack --require-approval never
   ```

### Change AWS Infrastructure (Add a New Service)

1. Edit the CDK stack files in `backend/infrastructure/stacks/`
2. Deploy:
   ```bash
   cd backend/infrastructure
   npx cdk deploy --all --require-approval never
   ```

### Add a New SSM Parameter

```bash
aws ssm put-parameter --name /hospitality/YOUR_KEY_NAME --type SecureString --value "your-value"
```

Then update the Lambda function to read it (edit the function code and the infrastructure copy).

---

## 9. Common Commands Cheat Sheet

### Quick Deploy (Website + Admin + API)

```bash
# Set credentials (run this first in every new terminal)
export AWS_ACCESS_KEY_ID=YOUR_AWS_ACCESS_KEY_ID
export AWS_SECRET_ACCESS_KEY=YOUR_AWS_SECRET_ACCESS_KEY
export AWS_REGION=eu-west-2
export AWS_DEFAULT_REGION=eu-west-2

# Deploy website
aws s3 sync frontend/website/ s3://hospitality-website-851725604758/ --delete

# Build and deploy admin
cd frontend/admin && npm run build && aws s3 sync dist/ s3://hospitality-website-851725604758/admin/ --delete && cd ../..

# Deploy API
cd backend/infrastructure && npx cdk deploy HospitalityApiStack --require-approval never && cd ../..

# Clear cache
aws cloudfront create-invalidation --distribution-id E2B9H4MV8JOBT5 --paths "/*"
```

### Quick Checks

```bash
# Check everything is working
curl -s -o /dev/null -w "Website: %{http_code}\n" https://yourcompany.com/
curl -s -o /dev/null -w "Admin: %{http_code}\n" https://admin.yourcompany.com/
curl -s -o /dev/null -w "API: %{http_code}\n" https://api.yourcompany.com/prod/flats

# Get latest logs for a function
aws logs filter-log-events --log-group-name /aws/lambda/Hospitality-auth-login --start-time $(date -d '1 hour ago' +%s%3N) --query 'events[*].message' --output text

# Test login
curl -s -X POST https://api.yourcompany.com/prod/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@yourcompany.com","password":"Admin@123456"}'
```

### Key AWS Resources Reference

| Resource                | Name/ID                                                                             | Where to Find                                   |
| ----------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------- |
| CloudFront Distribution | E2B9H4MV8JOBT5                                                                      | AWS Console → CloudFront                        |
| Website S3 Bucket       | hospitality-website-851725604758                                                       | AWS Console → S3                                |
| Admin S3 Bucket         | Hospitality-admin-851725604758                                                         | AWS Console → S3                                |
| Images S3 Bucket        | hospitality-images-851725604758                                                        | AWS Console → S3                                |
| API Gateway             | HospitalityApi (REST API)                                                              | AWS Console → API Gateway                       |
| IAM User                | jeffrey                                                                             | AWS Console → IAM → Users                       |
| Certificate ARN         | arn:aws:acm:us-east-1:851725604758:certificate/2babe930-2dd1-43f7-968a-99d03159e2a6 | AWS Console → ACM (us-east-1)                   |
| SSM Parameters          | /hospitality/\*                                                                        | AWS Console → Systems Manager → Parameter Store |
| CloudFormation Stacks   | HospitalityApiStack, HospitalityWebsiteStack, HospitalityNotificationStack                   | AWS Console → CloudFormation                    |
| Lambda Functions        | Hospitality-\* (37 functions)                                                          | AWS Console → Lambda                            |
| Hosted Zone ID          | (in AWS Console → Route 53)                                                         | AWS Console → Route 53 → Hosted zones           |
| API Gateway URL         | https://e0tid1m9fi.execute-api.eu-west-2.amazonaws.com/prod                         | AWS Console → API Gateway → Stages → prod       |
| CloudFront Domain       | d1t6a34gkk9pm5.cloudfront.net                                                       | AWS Console → CloudFront → Distribution         |

---

## Quick Start for Getting to AWS Console

1. Go to https://console.aws.amazon.com
2. Sign in with the root account or IAM user credentials
3. **Make sure you're in the right region** — Top right corner, select **EU (London) eu-west-2**
   - Exception: ACM (Certificate Manager) must be in **US East (N. Virginia) us-east-1**

---

## Understanding the CDK (Cloud Development Kit)

The CDK is how we define AWS infrastructure as code. Instead of clicking around the AWS Console, we write TypeScript code that creates the resources.

**Key files:**

- `backend/infrastructure/bin/Hospitality.ts` — Entry point, defines which stacks to deploy
- `backend/infrastructure/stacks/WebsiteStack.ts` — Defines S3, CloudFront, Route 53
- `backend/infrastructure/stacks/ApiStack.ts` — Defines API Gateway, Lambda functions
- `backend/infrastructure/stacks/CertificateStack.ts` — Defines SSL certificate

**When you run `cdk deploy`, it:**

1. Compiles the TypeScript code
2. Uploads the Lambda function code to S3
3. Creates a CloudFormation template (JSON)
4. Sends it to AWS CloudFormation service
5. CloudFormation creates/updates all the resources

**To see what CDK will change before deploying:**

```bash
cd backend/infrastructure
npx cdk diff
```

---

## Understanding the GitHub Actions (CI/CD)

There's a file at `.github/workflows/deploy.yml` that automates deployments. Every time you push code to the `main` branch, GitHub Actions runs and:

1. Builds the admin panel
2. Uploads website files to S3
3. Uploads admin files to S3
4. Deploys the API stack
5. Clears CloudFront cache

This means you can just `git push` and the site updates automatically. The AWS credentials are stored as GitHub Secrets (Repository → Settings → Secrets and variables → Actions).

---

## Final Tips

1. **MongoDB URI is sensitive** — If someone gets this, they can delete your entire database. It's stored in SSM Parameter Store as a SecureString.
2. **CloudFront cache** — Always run `create-invalidation` after uploading files, or your changes won't show for up to 24 hours.
3. **Lambda cold starts** — If a function hasn't been called in a while, it takes a few seconds to start. This is normal.
4. **Costs** — AWS charges for what you use. With this setup (free tier eligible):
   - S3: ~$0.023/GB/month
   - CloudFront: ~$0.085/GB for data transfer
   - Lambda: Free up to 1M requests/month
   - API Gateway: Free up to 1M API calls/month
5. **Always check the region** — Make sure you're in `eu-west-2` (London) when looking at resources in the console.
6. **Backup your MongoDB** — MongoDB Atlas has automatic backups. Enable them in the Atlas console.
