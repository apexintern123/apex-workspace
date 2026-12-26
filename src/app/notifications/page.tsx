import { requireActivePage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { NotificationList } from "@/modules/notifications/components/NotificationList";
import { getFeed } from "@/modules/notifications/server/service";

export default async function NotificationsPage() {
  const user = await requireActivePage();
  const { waiting, items } = await getFeed({ uid: user.uid, role: user.role });
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Notifications" description="Things waiting for you, and answers to your requests." />
      <NotificationList waiting={waiting} items={items} />
    </div>
  );
}
