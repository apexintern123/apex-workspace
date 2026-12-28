import Link from "next/link";
import { requireStaffPage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { istDateKey } from "@/lib/time";
import { HolidayManager } from "@/modules/holidays/components/HolidayManager";
import { listHolidays } from "@/modules/holidays/server/service";

export default async function HolidaysPage(props: { searchParams: Promise<{ year?: string }> }) {
  await requireStaffPage(); // admins and HR
  const { year: y } = await props.searchParams;
  const thisYear = Number(istDateKey(new Date()).slice(0, 4));
  const year = String(/^\d{4}$/.test(y ?? "") ? Number(y) : thisYear);
  const rows = await listHolidays(year);
  const link = "inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-brand-700 hover:bg-brand-50";
  return (
    <>
      <PageHeader title="Holidays" description="Company holidays are paid days. Nobody is marked absent or late on them." />
      <div className="mb-4 flex items-center gap-1">
        <Link href={`/admin/holidays?year=${Number(year) - 1}`} className={link}>
          ← {Number(year) - 1}
        </Link>
        <span className="px-3 text-sm font-semibold text-navy-900">{year}</span>
        <Link href={`/admin/holidays?year=${Number(year) + 1}`} className={link}>
          {Number(year) + 1} →
        </Link>
      </div>
      <HolidayManager year={year} rows={rows} />
    </>
  );
}
