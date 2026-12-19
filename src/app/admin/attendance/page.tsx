import { requirePage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";

export default async function Page() {
  await requirePage("admin");
  return (
    <>
      <PageHeader title="Attendance" description="Attendance records and corrections arrive in Phase 4." />
    </>
  );
}
