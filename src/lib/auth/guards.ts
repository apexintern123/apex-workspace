import "server-only";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/http";
import { getAccessState, type AccessState } from "./session";
import { isStaff, type Role } from "@/types";

export function homeFor(state: AccessState): string {
  switch (state.kind) {
    case "anonymous":
      return "/login";
    case "pending":
      return "/pending";
    case "disabled":
      return "/disabled";
    case "active":
      return isStaff(state.role) ? "/admin" : "/dashboard";
  }
}

type Active = Extract<AccessState, { kind: "active" }>;

/** For pages: returns the active user with this role, or redirects. */
export async function requirePage(role: Role): Promise<Active> {
  const state = await getAccessState();
  if (state.kind === "active" && state.role === role) return state;
  redirect(homeFor(state));
}

/** For pages every signed-in person can open (any role). */
export async function requireActivePage(): Promise<Active> {
  const state = await getAccessState();
  if (state.kind === "active") return state;
  redirect(homeFor(state));
}

/** For API routes: any active, signed-in person. */
export async function requireUserApi(): Promise<Active> {
  const state = await getAccessState();
  if (state.kind === "anonymous") throw new ApiError(401, "Please sign in.");
  if (state.kind !== "active") throw new ApiError(403, "Not allowed.");
  return state;
}

/** For pages in the admin area: administrators and HR. Admin-only pages use requirePage("admin"). */
export async function requireStaffPage(): Promise<Active> {
  const state = await getAccessState();
  if (state.kind === "active" && isStaff(state.role)) return state;
  redirect(homeFor(state));
}

/** For pages in the employee area: employees and HR (administrators do not clock in). */
export async function requireEmployeePage(): Promise<Active> {
  const state = await getAccessState();
  if (state.kind === "active" && state.role !== "admin") return state;
  redirect(homeFor(state));
}

/** For API routes: administrators and HR (monitoring and attendance corrections). */
export async function requireStaffApi(): Promise<Active> {
  const state = await getAccessState();
  if (state.kind === "anonymous") throw new ApiError(401, "Please sign in.");
  if (state.kind !== "active" || !isStaff(state.role)) throw new ApiError(403, "Not allowed.");
  return state;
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

/** For API routes: employees and HR can clock in and out. Administrators cannot. */
export async function requireWorkerApi(): Promise<Active> {
  const state = await getAccessState();
  if (state.kind === "anonymous") throw new ApiError(401, "Please sign in.");
  if (state.kind !== "active" || state.role === "admin") {
    throw new ApiError(403, "Only employees and HR can clock in and out.");
  }
  return state;
}
