import { requirePage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";

export default async function HistoryPage() {
  await requirePage("worker");
  return <PageHeader title="History" description="Your attendance history appears here from Phase 3." />;
}
