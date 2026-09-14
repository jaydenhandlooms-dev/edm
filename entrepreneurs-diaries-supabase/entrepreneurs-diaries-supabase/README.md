# Entrepreneur's Diaries — Supabase + Netlify

A storefront + inventory admin for your online business:
storefront with **WhatsApp ordering**, an **admin-built landing page**, product
management, a **hidden vendor ledger**, barcodes, and scan-to-sell.

This project is already wired to **Supabase** (database + image storage + admin
login) and ready to deploy to **Netlify**.

---

## What's inside
```
index.html            Vite entry (loads Tailwind via CDN — zero config)
package.json          dependencies + scripts
vite.config.js
netlify.toml          Netlify build + SPA redirect
.env.example          copy to .env and fill in your Supabase keys
supabase/schema.sql   run this once in Supabase to create tables + storage
src/App.jsx           the whole app (storefront + admin)
src/Login.jsx         admin email/password login
src/lib/supabase.js   Supabase client
src/lib/api.js        data layer (keeps public vs private data separate)
```

**Security model:** shoppers only ever read `pub:*` data (products, prices,
landing page). Your **vendor ledger, bank settlement, payments and cost data
live in `priv:*` rows that require an admin login to read or write.** Product
images go in a public Storage bucket at full quality (no 5 MB limit).

---

## Step 1 — Create the Supabase project
1. Go to https://supabase.com → **New project**. Pick a name + a database
   password (save it). Wait ~1 min for it to spin up.
2. Left sidebar → **SQL Editor** → **New query**. Open `supabase/schema.sql`
   from this project, paste the whole thing in, click **Run**. You should see
   "Success". This creates the `kv` table and the `product-images` bucket with
   the right access rules.
3. Left sidebar → **Storage** → confirm a bucket called **product-images**
   exists. (Table Editor → confirm a **kv** table exists.)

## Step 2 — Create your admin login
1. Left sidebar → **Authentication** → **Users** → **Add user** →
   enter the email + password you'll use to sign in as admin → **Create user**.
2. **Authentication → Providers → Email** → turn **OFF** "Allow new users to
   sign up" (so only you can log in). Keep "Confirm email" off for this single
   admin, or confirm the user manually.

## Step 3 — Get your API keys
1. Left sidebar → **Project Settings** (gear) → **API**.
2. Copy the **Project URL** and the **anon public** key.

## Step 4 — Run it locally (optional but recommended)
```bash
cp .env.example .env        # then edit .env:
# VITE_SUPABASE_URL=...     (Project URL from step 3)
# VITE_SUPABASE_ANON_KEY=... (anon public key from step 3)

npm install
npm run dev                 # open the printed http://localhost:5173
```
Click the small **lock icon** (top-right of the store) → sign in with your admin
email/password → add products, build your landing page, set your WhatsApp number
in **Settings**.

## Step 5 — Deploy to Netlify
**Recommended (GitHub):**
1. Push this folder to a new GitHub repo.
2. https://app.netlify.com → **Add new site → Import an existing project** →
   pick the repo.
3. Build settings are auto-detected from `netlify.toml`
   (build `npm run build`, publish `dist`).
4. **Site configuration → Environment variables → Add**:
   - `VITE_SUPABASE_URL` = your Project URL
   - `VITE_SUPABASE_ANON_KEY` = your anon public key
5. **Deploy**. Your store is live at `your-site.netlify.app`. Add a custom
   domain later under Domain settings.

> Env vars are baked in at build time, so if you add/change them, trigger a new
> deploy (Deploys → Trigger deploy).

**Quick alternative (no GitHub):** run `npm run build`, then drag the generated
`dist` folder onto app.netlify.com. You must still set the two env vars and
rebuild for them to take effect — the GitHub route is easier long-term.

---

## Notes
- **Mobile camera scanning (built in):** open **Scan / Sell → Scan with camera**
  on your live Netlify site and point the rear camera at a barcode. It uses the
  browser's native `BarcodeDetector` where available (Android/Chrome) and falls
  back to **`@zxing/browser`** on iPhone/Safari. USB/Bluetooth handheld scanners
  and typing the SKU + Enter still work too. Camera needs HTTPS, so it won't run
  in a local `file://` page — `npm run dev` (localhost) and Netlify are both fine.
- **Product status:** each product has an **Active/Inactive** status (inactive =
  hidden from the store) plus automatic **Out of stock** when remaining hits 0.
  Out-of-stock items stay listed but show a disabled state with an "ask
  availability" WhatsApp option.
- **WhatsApp Buy now:** every in-stock card and the product page have a **Buy now**
  button that opens WhatsApp with the item pre-filled. Set your number in
  admin → Settings.
- The old "Admin passcode" card in Settings is no longer used — security is now
  the Supabase login. You can ignore or remove it.
- Product photos are public (that's normal for a store). Everything financial is
  private and login-gated.
