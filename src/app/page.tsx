import { redirect } from "next/navigation";
import { getAccessState } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/guards";

export default async function Home() {
  redirect(homeFor(await getAccessState()));
}
