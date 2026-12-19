import { requirePage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";

export default async function DashboardPage() {
  const user = await requirePage("worker");
  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(" ")[0]}`} description="Clock in and out arrives in Phase 3." />
    </>
  );
}
