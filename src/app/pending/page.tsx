import { redirect } from "next/navigation";
import { getAccessState } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/guards";
import { OnboardingWizard } from "@/modules/onboarding/components/OnboardingWizard";
import { getOnboarding } from "@/modules/onboarding/server/service";

export const dynamic = "force-dynamic";

// New sign-ins fill in the onboarding steps here. Access opens only after an administrator or HR approves.
export default async function PendingPage() {
  const state = await getAccessState();
  if (state.kind !== "pending") redirect(homeFor(state));
  const view = await getOnboarding(state.uid, state.email);
  return <OnboardingWizard view={view} name={state.name} email={state.email} />;
}
