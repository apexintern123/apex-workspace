import { redirect } from "next/navigation";
import { getAccessState } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/guards";
import { StatusScreen } from "@/components/layout/StatusScreen";

export default async function PendingPage() {
  const state = await getAccessState();
  if (state.kind !== "pending") redirect(homeFor(state));
  return (
    <StatusScreen
      title="Waiting for approval"
      message="Your request has been sent to the administrators. You'll get access once one of them approves it. Sign in again after that."
      email={state.email}
    />
  );
}
