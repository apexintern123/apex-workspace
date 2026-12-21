import { requirePage } from "@/lib/auth/guards";
import { getSettings } from "@/modules/settings/server/service";
import { SettingsForm } from "@/modules/settings/components/SettingsForm";
import { PageHeader } from "@/components/layout/PageHeader";

export default async function SettingsPage() {
  await requirePage("admin"); // administrators only
  const settings = await getSettings();
  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" description="These rules decide who is marked late or absent in reports." />
      <SettingsForm settings={settings} />
    </div>
  );
}
