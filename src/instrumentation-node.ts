import { logServerError } from "@/lib/errors/log";

/** Node-only part of instrumentation (it uses the Admin SDK, which the edge runtime can't load). */
export async function recordRequestError(err: unknown, request: { path: string; method: string }) {
  await logServerError(err, `${request.method} ${request.path.split("?")[0]}`);
}
