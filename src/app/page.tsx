import { redirect } from "next/navigation";

// Phase 2 will route by role (admin to /admin, worker to /dashboard).
export default function Home() {
  redirect("/login");
}
