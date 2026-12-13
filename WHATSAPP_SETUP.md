# WhatsApp Bot + PWA Sync Setup (Netlify + Meta Cloud API)

This repo includes a complete multi-user backend using **Netlify Functions** and **Netlify Database (Postgres)** that syncs attendance between **WhatsApp** and the **PWA**.

## Architecture

```text
Student (WhatsApp) ──> Meta WhatsApp Cloud API ──> /api/whatsapp/webhook ──> Netlify Postgres
                                                                                  ▲
Student (PWA)      <────────────────────────────── /api/attendance       <────────┘
```

- Database schema migration: `netlify/database/migrations/20261213124500_init_whatsapp_attendance.sql`
- WhatsApp webhook: `netlify/functions/whatsapp-webhook.mts`
- PWA sync API: `netlify/functions/attendance-sync.mts`
- Command parser & IST helpers: `netlify/functions/lib/whatsappLogic.mts`

## Step 1 — Deploy to Netlify

1. Connect `rrahulkumar96312-max/cv-raman-cse4-attendance` on Netlify (Build command: `npm run build`, Publish directory: `dist`).
2. Because `@netlify/database` is installed in `package.json`, Netlify provisions Postgres and automatically runs migrations in `netlify/database/migrations/` on deploy.

## Step 2 — Set Environment Variables in Netlify

Go to **Site configuration → Environment variables** (scope: **Functions**, mark tokens/secrets as **Secret**):

| Variable | Value |
| --- | --- |
| `WHATSAPP_VERIFY_TOKEN` | Any random string you choose (e.g. `cvrp-cse4-secret-2026`) |
| `WHATSAPP_ACCESS_TOKEN` | From Meta App → WhatsApp → API Setup |
| `WHATSAPP_PHONE_NUMBER_ID` | From Meta App → WhatsApp → API Setup |
| `WHATSAPP_APP_SECRET` | *(Recommended)* From Meta App → Settings → Basic → App Secret |

Redeploy after adding environment variables.

## Step 3 — Configure Meta WhatsApp Cloud API

1. Go to [developers.facebook.com](https://developers.facebook.com/) → **Create App** → **Business** → add **WhatsApp**.
2. Open **WhatsApp → Configuration → Webhook → Edit**:
   - **Callback URL:** `https://<your-netlify-site>.netlify.app/api/whatsapp/webhook`
   - **Verify token:** exact same string as `WHATSAPP_VERIFY_TOKEN`
   - Click **Verify and save**.
3. Under **Webhook fields**, subscribe to **`messages`**.
4. Add your (and classmates') test phone numbers under **WhatsApp → API Setup → To** while using the free Meta test number.

## Step 4 — Use on WhatsApp

Send any of these commands to the bot number:

- `today` — List today's classes with numbers
- `all p` / `all a` — Mark the whole day Present or Absent
- `p os` / `a dbms` / `off cn` — Mark by subject name
- `p 1` / `a 2` — Mark by class number from `today`
- `clear` — Clear today's marks
- `status` — Show overall % and per-subject breakdown
- `gr1` / `gr2` / `gr3` — Switch practical lab group
- `name Rahul` — Save your name

## Step 5 — Sync with the PWA

Open the PWA, tap the top-left header (**4th Sem CSE**), enter your **WhatsApp number with country code** (e.g. `919876543210`), and click **Save Profile**. Your marks now sync both ways.
