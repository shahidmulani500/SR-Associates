# S.R. Associates — Deployment & Backend Setup Guide

Follow these steps to connect your Google Sheet, Telegram alerts, Google Analytics 4, and host the website on **Cloudflare Pages** or **Netlify**.

---

## Step 1: Create the Google Sheet
1. Go to [Google Sheets](https://sheets.google.com) and create a new blank spreadsheet (e.g. `SR Associates Enquiries`).
2. Keep the sheet **Private** (do not share it publicly).

---

## Step 2: Deploy Google Apps Script (`backend/Code.gs`)
1. In your Google Sheet, click **Extensions → Apps Script**.
2. Delete any default code and paste the entire contents of `backend/Code.gs`.
3. Click **Save** (Ctrl+S).
4. Select **`setupRegister`** from the function dropdown at the top and click **Run** once (this creates the `Enquiries` & `Summary` tabs, dropdowns, status colors, Restricted sharing, and the nightly `.xlsx` backup trigger).
5. Click **Deploy → New deployment**:
   - Select type: **Web app**
   - Description: `SR Associates Enquiry API`
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Click **Deploy**, authorize the requested permissions (Sheets, Drive, MailApp), and copy the **Web app URL** (`https://script.google.com/macros/s/.../exec`).

> **Security note:** `backend/Code.gs` only implements `doPost` (append-only). There is no `doGet` endpoint, so no visitor can read, list, or download enquiries.

---

## Step 3: Set Up Instant Telegram Alerts (Optional)
1. Open Telegram and message `@BotFather`.
2. Send `/newbot`, choose a name and username, and copy the **Bot Token**.
3. Start a chat with your new bot (or add it to your team group), then open `https://api.telegram.org/bot<YOUR_TOKEN>/getUpdates` in your browser to find your **Chat ID**.
4. In Apps Script, go to **Project Settings → Script Properties → Add script property**:
   - `TELEGRAM_BOT_TOKEN` = your bot token
   - `TELEGRAM_CHAT_ID` = your chat ID

---

## Step 4: Add Environment Variables
In your hosting provider (or local `.env` file copied from `.env.example`):
- `VITE_APPS_SCRIPT_URL` = your Google Apps Script Web App URL
- `VITE_GA4_ID` = your Google Analytics 4 Measurement ID (optional, e.g. `G-XXXXXXXXXX`)

---

## Step 5: Host on Cloudflare Pages or Netlify
Both platforms work with `public/_redirects` (`/* /index.html 200`) so refreshing any route (`/services`, `/contact`, etc.) works cleanly.

- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Node version:** `20` or `24`

### Connect Your Custom Domain
1. In Cloudflare Pages or Netlify, open **Custom domains → Add domain**.
2. Point your domain's DNS `CNAME` (or nameservers) as instructed by the dashboard.
3. Update `public/sitemap.xml` and `public/robots.txt` with your live domain URL.
