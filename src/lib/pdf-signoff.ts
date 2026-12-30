import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { PDFDocument, PDFPage } from "pdf-lib";
import { adminDb } from "@/lib/firebase/admin";

/**
 * The director's signature, the "For ... Private Limited / Director" stamp and the round company seal.
 * They are NOT in git. They live in the database (settings/signoff, uploaded with scripts/upload-signoff.mjs)
 * and, on a developer machine only, in the git-ignored private-assets folder.
 */
type Images = { signature: Uint8Array; stamp: Uint8Array; seal: Uint8Array };
const FILES = { signature: "admin-signature.png", stamp: "director-stamp.png", seal: "company-seal.png" } as const;

let cache: { at: number; images: Images } | null = null;

async function loadImages(): Promise<Images | null> {
  if (cache?.images && Date.now() - cache.at < 5 * 60_000) return cache.images;
  let images: Images | null = null;
  try {
    const x = (await adminDb().collection("settings").doc("signoff").get()).data();
    if (x && typeof x.signature === "string" && typeof x.stamp === "string" && typeof x.seal === "string") {
      images = { signature: Buffer.from(x.signature, "base64"), stamp: Buffer.from(x.stamp, "base64"), seal: Buffer.from(x.seal, "base64") };
    }
  } catch {
    /* no database here (for example in unit tests): try the local folder below */
  }
  if (!images) {
    try {
      const dir = path.join(process.cwd(), "private-assets");
      const [signature, stamp, seal] = await Promise.all(Object.values(FILES).map((f) => readFile(path.join(dir, f))));
      images = { signature, stamp, seal };
    } catch {
      images = null;
    }
  }
  if (images) cache = { at: Date.now(), images }; // a miss is never cached, so uploading the images works straight away
  return images;
}

/**
 * Stamps the company's authorised sign-off on a page: the signature above the director stamp, and the round
 * seal next to the signature. `x` is the left edge, `baseY` the bottom edge of the stamp, `stampWidth` sets the
 * overall size. `seal` puts the round seal exactly where the page needs it (bottom-left corner and size); without it the seal sits beside the signature. If the images have not been uploaded yet, nothing is drawn. Returns the block's height.
 */
export async function drawSignoff(doc: PDFDocument, page: PDFPage, opts: { x: number; baseY: number; stampWidth: number; seal?: { x: number; y: number; size: number } }) {
  const images = await loadImages();
  if (!images) return 0;
  const [sig, stamp, seal] = await Promise.all([doc.embedPng(images.signature), doc.embedPng(images.stamp), doc.embedPng(images.seal)]);
  const { x, baseY, stampWidth } = opts;
  const stampH = (stamp.height / stamp.width) * stampWidth;
  const sigW = stampWidth * 0.72;
  const sigH = (sig.height / sig.width) * sigW;
  const sealD = opts.seal?.size ?? stampWidth * 0.42;
  const blockH = stampH + 2 + sigH;

  page.drawImage(stamp, { x, y: baseY, width: stampWidth, height: stampH });
  page.drawImage(sig, { x: x + 4, y: baseY + stampH + 2, width: sigW, height: sigH });
  page.drawImage(seal, {
    x: opts.seal?.x ?? x + stampWidth - sealD * 0.1,
    y: opts.seal?.y ?? baseY + (blockH - sealD) / 2,
    width: sealD,
    height: sealD,
  });
  return blockH;
}

/** Whether the sign-off images are available (used to warn staff when they are missing). */
export async function signoffAvailable() {
  return (await loadImages()) !== null;
}
