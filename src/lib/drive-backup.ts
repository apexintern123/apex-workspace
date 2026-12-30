import "server-only";
import { GoogleAuth } from "google-auth-library";
import { adminDb } from "@/lib/firebase/admin";
import { logServerError } from "@/lib/errors/log";

/** The shared drive that holds the backup. Service accounts have no storage of their own, so it has to be a Shared Drive. The ID is not a secret: only members can open it. */
const FOLDER_ID = process.env.DRIVE_BACKUP_FOLDER_ID || "0AL0Btjb6lw9KUk9PVA";
const SD = "supportsAllDrives=true";
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";

let auth: GoogleAuth | null = null;
async function token(): Promise<string> {
  auth ??= new GoogleAuth({
    credentials: {
      client_email: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
      private_key: (process.env.FIREBASE_ADMIN_PRIVATE_KEY ?? "").replace(/\\n/g, "\n"),
    },
    projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });
  const t = await auth.getAccessToken();
  if (!t) throw new Error("Could not get a Google Drive access token.");
  return t;
}

async function drive(path: string, init: RequestInit & { upload?: boolean } = {}) {
  const res = await fetch(`${init.upload ? UPLOAD : API}${path}${path.includes("?") ? "&" : "?"}${SD}`, { ...init, headers: { Authorization: `Bearer ${await token()}`, ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`Drive ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<Record<string, unknown>>;
}

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
const safe = (s: string) => s.replace(/[\\/:*?"<>|]/g, "").trim().slice(0, 60) || "Employee";
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" };

async function personFolder(uid: string, label: string): Promise<string> {
  const q = `'${FOLDER_ID}' in parents and trashed=false and mimeType='application/vnd.google-apps.folder' and appProperties has { key='uid' and value='${esc(uid)}' }`;
  const found = (await drive(`/files?q=${encodeURIComponent(q)}&fields=files(id,name)&includeItemsFromAllDrives=true&corpora=allDrives`)) as { files?: { id: string; name: string }[] };
  const hit = found.files?.[0];
  if (hit) {
    if (hit.name !== label) await drive(`/files/${hit.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: label }) });
    return hit.id;
  }
  const made = await drive(`/files?fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: label, mimeType: "application/vnd.google-apps.folder", parents: [FOLDER_ID], appProperties: { uid } }),
  });
  return String(made.id);
}

async function putFile(parent: string, name: string, mime: string, data: Buffer) {
  const q = `'${parent}' in parents and trashed=false and name='${esc(name)}'`;
  const found = (await drive(`/files?q=${encodeURIComponent(q)}&fields=files(id)&includeItemsFromAllDrives=true&corpora=allDrives`)) as { files?: { id: string }[] };
  const id = found.files?.[0]?.id;
  const boundary = `b${Date.now().toString(36)}`;
  const meta = JSON.stringify(id ? { name } : { name, parents: [parent] });
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`),
    data,
    Buffer.from(`\r\n--${boundary}--`),
  ]);
  await drive(`${id ? `/files/${id}` : "/files"}?uploadType=multipart&fields=id`, {
    method: id ? "PATCH" : "POST",
    upload: true,
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
  });
}

/** Copies one person's uploaded documents to Drive: a folder per person, one file per document. Safe to run again. Returns how many files were saved. */
export async function backupEmployeeDocuments(uid: string): Promise<number> {
  const db = adminDb();
  const [user, docs] = await Promise.all([db.collection("users").doc(uid).get(), db.collection("onboardingDocs").where("uid", "==", uid).get()]);
  if (docs.empty) return 0;
  const u = user.data();
  const onboarding = (await db.collection("onboarding").doc(uid).get()).data();
  const name = safe(String(u?.name ?? onboarding?.details?.fullName ?? uid));
  const label = u?.employeeId ? `${u.employeeId} ${name}` : `${name} (${uid.slice(0, 6)})`;
  const folder = await personFolder(uid, label);
  let n = 0;
  for (const d of docs.docs) {
    const x = d.data();
    const mime = String(x.mime);
    await putFile(folder, `${String(x.key)}.${EXT[mime] ?? "bin"}`, mime, Buffer.from(x.data as Uint8Array));
    n += 1;
  }
  return n;
}

/** Never throws: a Drive problem must not stop an approval. It lands in the System page error log instead. */
export async function backupQuietly(uid: string): Promise<void> {
  try {
    await backupEmployeeDocuments(uid);
  } catch (e) {
    await logServerError(e, "drive-backup");
  }
}

/** Everyone who has documents on file. Used by the admin "back up all" button. */
export async function backupEveryone(): Promise<{ people: number; files: number; failed: number }> {
  const snap = await adminDb().collection("onboardingDocs").select("uid").get();
  const uids = [...new Set(snap.docs.map((d) => String(d.data().uid)))];
  let files = 0;
  let failed = 0;
  for (const uid of uids) {
    try {
      files += await backupEmployeeDocuments(uid);
    } catch (e) {
      failed += 1;
      await logServerError(e, "drive-backup");
    }
  }
  return { people: uids.length, files, failed };
}
