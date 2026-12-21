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

## Reports and Excel export

Admin > Reports shows totals and employee-wise hours for any date range, with **Download Excel** and **Download CSV**.
The workbook has four sheets: Summary, Attendance grid (P/L/A/W per day, colour coded), Daily report (one row per employee per day), and Sessions.

Rules used for Present / Late / Absent are set in Admin > Settings (start time, grace minutes, weekly off days). Absences count only after an employee's joining date (editable on the employee page). Reports cover at most 92 days.

## Git

```
git init
git add .
git commit -m "Phase 1: foundation"
```

## Phases

1 Foundation, 2 Authentication (Google sign-in, approval queue, enable/disable), 3 Attendance, 4 Administration, 5 Reporting, 6 Security and deployment.
