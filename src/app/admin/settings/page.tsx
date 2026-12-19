import { requirePage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";

export default async function Page() {
  await requirePage("admin");
  return (
    <>
      <PageHeader title="Settings" description="Settings arrive in a later phase." />
    </>
  );
}
