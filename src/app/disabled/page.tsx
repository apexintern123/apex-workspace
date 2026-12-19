import { redirect } from "next/navigation";
import { getAccessState } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/guards";
import { StatusScreen } from "@/components/layout/StatusScreen";

export default async function DisabledPage() {
  const state = await getAccessState();
  if (state.kind !== "disabled") redirect(homeFor(state));
  return (
    <StatusScreen
      title="Your account is disabled"
      message="You no longer have access to the portal. If you think this is a mistake, contact your administrator."
      email={state.email}
    />
  );
}
