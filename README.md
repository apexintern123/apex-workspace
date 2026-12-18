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

## Git

```
git init
git add .
git commit -m "Phase 1: foundation"
```

## Phases

1 Foundation (this), 2 Authentication, 3 Attendance, 4 Administration, 5 Reporting, 6 Security and deployment.
