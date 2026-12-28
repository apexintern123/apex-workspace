import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Wraps a route handler so every failure becomes a clean JSON error. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    if (e instanceof ZodError) {
      return NextResponse.json({ error: e.issues[0]?.message ?? "Invalid input" }, { status: 400 });
    }
    if ((e as { code?: number })?.code === 9) {
      return NextResponse.json(
        { error: "The database index is still being set up. Try again in a few minutes." },
        { status: 503 },
      );
    }
    console.error(e);
    // Best effort: lets an administrator see it on the System page.
    await import("@/lib/errors/log").then((m) => m.logServerError(e, "API")).catch(() => null);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
