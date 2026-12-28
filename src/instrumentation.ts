// Next.js calls this for every unexpected server error (pages, route handlers, server actions).
export async function onRequestError(err: unknown, request: { path: string; method: string }) {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { recordRequestError } = await import("./instrumentation-node");
    await recordRequestError(err, request);
  }
}
