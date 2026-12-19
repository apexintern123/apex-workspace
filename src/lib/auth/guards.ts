import "server-only";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/http";
import { getAccessState, type AccessState } from "./session";
import type { Role } from "@/types";

export function homeFor(state: AccessState): string {
  switch (state.kind) {
    case "anonymous":
      return "/login";
    case "pending":
      return "/pending";
    case "disabled":
      return "/disabled";
    case "active":
      return state.role === "admin" ? "/admin" : "/dashboard";
  }
}

type Active = Extract<AccessState, { kind: "active" }>;

/** For pages: returns the active user with this role, or redirects. */
export async function requirePage(role: Role): Promise<Active> {
  const state = await getAccessState();
  if (state.kind === "active" && state.role === role) return state;
  redirect(homeFor(state));
}

/** For API routes: throws 401/403 unless the caller is an active admin. */
export async function requireAdminApi(): Promise<Active> {
  const state = await getAccessState();
  if (state.kind === "anonymous") throw new ApiError(401, "Please sign in.");
  if (state.kind !== "active" || state.role !== "admin") {
    throw new ApiError(403, "Administrators only.");
  }
  return state;
}

/** For API routes: throws unless the caller is an active employee (worker role). */
export async function requireWorkerApi(): Promise<Active> {
  const state = await getAccessState();
  if (state.kind === "anonymous") throw new ApiError(401, "Please sign in.");
  if (state.kind !== "active" || state.role !== "worker") {
    throw new ApiError(403, "Only employees can clock in and out.");
  }
  return state;
}
