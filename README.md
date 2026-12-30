# Apex Workspace (ApexAI)

Starts as an employee attendance portal and grows into a workforce/ERP platform. Code is organised by module under `src/modules`.

Stack: Next.js 14 (App Router), strict TypeScript, Tailwind, Firebase (Auth + Firestore), Firebase Admin SDK in Next.js route handlers. Spark plan, no Cloud Functions.

## Run locally

1. `npm install`
2. Open `.env.local` and fill the blanks (see below).
3. `npm run dev`, then open http://localhost:3000
4. Visit http://localhost:3000/api/health. It should say `{"ok":true,"missing":[]}`.

## Filling .env.local

Public values (Firebase console > Project settings > General > Your apps):
`NEXT_PUBLIC_FIREBASE_API_KEY`, `..._MESSAGING_SENDER_ID`, `..._APP_ID`. The project ID, auth domain and bucket are already filled.

Server values, from the service account JSON you downloaded (open it in Notepad):
- `FIREBASE_ADMIN_CLIENT_EMAIL` = the `client_email` value
- `FIREBASE_ADMIN_PRIVATE_KEY` = the `private_key` value, kept inside double quotes with the `\n` characters left as they are

Never commit `.env.local`, never paste the key into chat, and keep the JSON file outside this folder.

## First administrator (one time)

1. Run `npm run dev` and open http://localhost:3000. Click **Continue with Google** with the account that should be the first admin. You will see "Waiting for approval". That is expected.
2. Stop the server (Ctrl + C) and run: `npm run make-admin -- that-account@gmail.com`
3. Start `npm run dev` again and sign in. You land on /admin.

After that, everyone else is approved from **Admin > Employees > Pending requests**.

## Database index (once, for attendance history)

History queries need a Firestore index. From the project folder, signed in as the Google account that owns the Firebase project:

```
npx firebase-tools login
npx firebase-tools deploy --only firestore:indexes --project apex-workspace-c66a5
```

It deploys two indexes (history, and attendance filtered by employee). Re-run this command whenever `firestore.indexes.json` changes. Each takes a minute or two to build; until then the affected lists show a short notice instead of data.

## Emailing salary slips
Admin and HR can email a closed month's slip (PDF attached) to the employee from the Payroll page. It sends from the company mailbox over SMTP. Set these on Vercel and in `.env.local`:

- `SMTP_USER`: the mailbox to send from. Emails go out from karanrathod19@apexsmarthome.in with pratikshadubey16@apexsmarthome.in in CC, so use karanrathod19@apexsmarthome.in here (Google Workspace)
- `SMTP_PASSWORD`: a Google **App Password** for that mailbox (Google Account > Security > 2-Step Verification must be on > App passwords). Not the normal password.
- Optional: `MAIL_FROM_NAME`, `MAIL_FROM`, `MAIL_CC`, `MAIL_REPLY_TO`, `SMTP_HOST`, `SMTP_PORT` (default smtp.gmail.com, 465).

Without these, the button shows "Email is not set up yet" and nothing is sent.

## Reports and Excel export

Admin > Reports shows totals and employee-wise hours for any date range, with **Download Excel** and **Download CSV**.
The workbook has four sheets: Summary, Attendance grid (P/L/A/W per day, colour coded), Daily report (one row per employee per day), and Sessions.

Rules used for Present / Late / Absent are set in Admin > Settings (start time, grace minutes, weekly off days). Absences count only after an employee's joining date (editable on the employee page). Reports cover at most 92 days.

## Deployment (Vercel)

**How auto-deploy works.** The repo is connected to Vercel through its GitHub integration.
- Every push to `main` builds and goes live on production automatically.
- Every other branch and every pull request gets its own preview URL.
- GitHub Actions (`.github/workflows/ci.yml`) runs type check, lint and build on every pull request and push to `main`. Merge only when it is green.

**Region.** `vercel.json` pins functions to Mumbai (`bom1`), next to Firestore in asia-south1.

**Environment variables** live in Vercel > Project > Settings > Environment Variables (Production, Preview and Development). The same nine names as `.env.example`. Paste `FIREBASE_ADMIN_PRIVATE_KEY` **without** the surrounding double quotes. After changing a variable, redeploy (Deployments > latest > Redeploy) for it to take effect.

**Check a deploy:** open `https://<your-domain>/api/health`. It should say `{"ok":true,"missing":[]}`.

**Google sign-in on a new domain:** add the domain in Firebase console > Authentication > Settings > Authorized domains, or sign-in fails with `auth/unauthorized-domain`. Preview URLs are not authorized, so test sign-in on production.

**Roll back:** Vercel > Deployments > pick an older working deployment > ⋯ > **Promote to Production**. It goes live in seconds. Then fix the code and push again.

**Security**
- Headers are set in `next.config.mjs`.
- `src/middleware.ts` refuses any data-changing `/api` request whose `Origin` is another website (CSRF guard).
- `/api/auth/session` is rate limited per IP (best effort, in memory) and capped at 300 pending requests.
- **Reject and block this email** (Admin > Employees > Pending) adds the address to the `blockedEmails` collection. To unblock someone, delete their document in the Firebase console (Firestore > `blockedEmails`).

## Tests

`npm test` runs Vitest on the IST time helpers and the attendance report rules (`tests/`). CI runs them on every pull request.

## Git

```
git add .
git commit -m "message"
git push
```

Pushing to `main` deploys to production.

## Phases

1 Foundation, 2 Authentication (Google sign-in, approval queue, enable/disable), 3 Attendance, 4 Administration, 5 Reporting, 6 Security and deployment.
