import { requirePage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";

export default async function Page() {
  await requirePage("admin");
  return (
    <>
      <PageHeader title="Reports" description="Reports and exports arrive in Phase 5." />
    </>
  );
}
