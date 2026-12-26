"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { card } from "@/components/ui/styles";
import { formatIst } from "@/lib/time";
import type { NotificationRow, WaitingItem } from "../types";

export function NotificationList({ waiting, items }: { waiting: WaitingItem[]; items: NotificationRow[] }) {
  const router = useRouter();
  // Keep what was unread when the page opened, so the dots stay while you read.
  const [shown] = useState(items);
  const hasUnread = items.some((i) => !i.read);

  // Opening the list marks everything as read.
  useEffect(() => {
    if (!hasUnread) return;
    fetch("/api/notifications/read", { method: "POST" })
      .then(() => router.refresh())
      .catch(() => {});
  }, [hasUnread, router]);

  return (
    <>
      {waiting.length > 0 && (
        <>
          <h2 className="mb-3 text-sm font-semibold text-navy-900">Waiting for you</h2>
          <ul className="mb-8 grid gap-2">
            {waiting.map((w) => (
              <li key={w.text}>
                <Link href={w.href} className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
                  <span>{w.text}</span>
                  <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mb-3 text-sm font-semibold text-navy-900">Updates</h2>
      {shown.length === 0 ? (
        <p className={`${card} px-4 py-8 text-center text-sm text-slate-500`}>No updates yet. Answers to your requests will show up here.</p>
      ) : (
        <ul className={`${card} divide-y divide-slate-200`}>
          {shown.map((n) => (
            <li key={n.id}>
              <Link href={n.href} className="flex min-h-14 items-start gap-3 px-4 py-3">
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-red-600"}`} aria-label={n.read ? undefined : "New"} />
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm text-navy-900">{n.text}</span>
                  {n.createdAt && <span className="mt-0.5 block text-xs text-slate-500">{formatIst(new Date(n.createdAt))}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
