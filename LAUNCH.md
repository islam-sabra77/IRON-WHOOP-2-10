# Launch checklist

Steps that can only be done outside the code, in your Netlify, WHOOP and Anthropic accounts.

## 1. Netlify environment variables

Netlify → Site configuration → Environment variables:

| Variable | Needed for | Notes |
| --- | --- | --- |
| `WHOOP_CLIENT_ID` | WHOOP connect | From your WHOOP developer app. Set it explicitly; the code's built-in fallback is your personal test app. |
| `WHOOP_CLIENT_SECRET` | WHOOP connect | Never commit it. |
| `ANTHROPIC_API_KEY` | InBody reading, Arabic translations, meal-photo estimates, AI coach review | Without it those features turn themselves off. |
| `OURA_CLIENT_ID`, `OURA_CLIENT_SECRET` | Oura connect | Create an app at cloud.ouraring.com/oauth/applications with redirect URI `https://<your site>/api/oura-callback`. Without them the Oura button explains it isn't set up yet. |
| `AI_MONTHLY_CAP` | Cost control | Max paid AI calls per month across all users (default 3000). |
| `ACCOUNT_SECRET` | User accounts | Any long random string (at least 16 characters, ideally 40 or more). It locks the account copy of each backup key. Set it once and never change it: changing it stops every account from signing in. Mark it as a secret. |
| `RESEND_API_KEY` | Account emails (confirm the email, reset the password) | From resend.com after you verify trainiron.com there. Accounts stay hidden in the app until both this and `ACCOUNT_SECRET` are set. |
| `MAIL_FROM` | Account emails (optional) | Sender shown in emails. Default `IRON <no-reply@trainiron.com>`. |
| `ERROR_LOG_KEY` | Reading error reports and feedback | Any long random string. Open `https://<your-site>/admin.html` and enter it to see feedback and error reports by date. |

## 1b. Account emails (Resend)

1. Make a free account at resend.com (3,000 emails a month, 100 a day).
2. In Resend, open Domains, add `trainiron.com`, and pick a region.
3. Resend shows a few DNS records (MX, TXT for SPF and DKIM). Add each one in Cloudflare → trainiron.com → DNS, with the proxy (orange cloud) off for these records. Click Verify in Resend.
4. In Resend, open API Keys, make a key with "Sending access" for trainiron.com, and paste it into Netlify as `RESEND_API_KEY`.
5. Add `ACCOUNT_SECRET` in Netlify, then redeploy. Account sign-up appears in Settings → Your data → Account.

## 2. WHOOP (before other people connect)

1. In the WHOOP developer dashboard, open your app and check how many members it allows and whether it needs review before public use. Read WHOOP's current developer terms; they change.
2. Add your live site's address to the app's redirect URLs: `https://<your-site>/api/whoop-callback`.
3. Make sure the app asks for the scopes IRON uses: recovery, cycles, sleep, workout, profile and body measurements, plus offline access.
4. Fill in the app's privacy policy URL (`https://<your-site>/privacy.html`) and terms URL (`https://<your-site>/terms.html`).
5. Test with a WHOOP account that isn't yours.

## 3. Anthropic

Set a monthly spend limit in the Anthropic console as a second safety net, on top of `AI_MONTHLY_CAP`.

## 4. Before announcing

- **Still to do: replace the placeholders.** `privacy.html` ("Who runs IRON" and "Your rights where you live") and `terms.html` ("Who runs IRON and contact") show `[Owner name]`, `[Country]` and `[contact email]`. Search both files for `[` and put in the real owner (your name or company), the country you run IRON from, and a contact email people can write to. The country is where the owner is based, not where each user is. For a paid or large public launch, have a lawyer review both pages.
- On an iPhone: add IRON to the Home Screen, turn on alerts, run "Test in 10 s", and connect WHOOP.
- Turn on cloud backup on your own phone before any big update.

## Built-in protections (no action needed)

- Rate limits on every server route, per device, by hashed IP (`netlify/lib/guard.mjs`).
- Monthly AI budget (`AI_MONTHLY_CAP`).
- Security headers and a content security policy (`netlify.toml`): only IRON's own scripts, Google Fonts and YouTube are allowed.
- Storage persistence request, a loud warning if a save fails, and a Home reminder until cloud backup is on.
