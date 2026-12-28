"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import { formatDuration, formatIstTime } from "@/lib/time";

export type CalDay = {
  date: string;
  status: "PRESENT" | "LATE" | "ABSENT" | "OFF" | "NOT_YET" | "NA" | "LEAVE" | "HOLIDAY";
  holiday?: string;
  firstIn: string | null;
  lastOut: string | null;
  seconds: number;
  sessions: number;
  lateByMinutes: number;
  leavePaid?: boolean;
  note: string;
  /** Forgot to clock out: warning, cut (half day) or waived. */
  missedOutcome?: "warning" | "cut" | "waived";
  /** The session to correct, when the person can still ask HR to fix it. */
  fixId?: string;
  fixPending?: boolean;
};

type Props = { label: string; prevHref: string | null; nextHref: string | null; todayKey: string; firstWeekday: number; days: CalDay[]; indexMissing?: boolean };

const DOT: Record<CalDay["status"], string> = {
  PRESENT: "bg-emerald-100 text-emerald-800",
  LATE: "bg-amber-100 text-amber-900",
  ABSENT: "bg-red-100 text-red-800",
  LEAVE: "bg-sky-100 text-sky-800",
  OFF: "bg-slate-100 text-slate-500",
  HOLIDAY: "bg-violet-100 text-violet-800",
  NOT_YET: "bg-white text-slate-700",
  NA: "bg-white text-slate-300",
};
const LABEL: Record<CalDay["status"], string> = {
  PRESENT: "Present",
  LATE: "Late",
  ABSENT: "Absent",
  LEAVE: "On leave",
  HOLIDAY: "Holiday",
  OFF: "Day off",
  NOT_YET: "Not yet",
  NA: "Before you joined",
};

/** A company holiday colours the cell, unless the person worked or was absent on it. */
const tone = (d: CalDay): CalDay["status"] => (d.holiday && ["NA", "OFF", "NOT_YET", "HOLIDAY"].includes(d.status) ? "HOLIDAY" : d.status);

export function AttendanceCalendar({ label, prevHref, nextHref, todayKey, firstWeekday, days, indexMissing }: Props) {
  const initial = days.find((d) => d.date === todayKey)?.date ?? days[0]?.date ?? "";
  const [selected, setSelected] = useState(initial);
  const day = days.find((d) => d.date === selected);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [fixMsg, setFixMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function sendFix(e: React.FormEvent<HTMLFormElement>, attendanceId: string) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setFixMsg(null);
    try {
      const res = await fetch("/api/corrections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attendanceId, clockOut: f.get("clockOut"), note: f.get("note") }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setFixMsg({ ok: false, text: data.error ?? "Something went wrong. Try again." });
      else {
        setFixMsg({ ok: true, text: "Sent to HR." });
        router.refresh();
      }
    } catch {
      setFixMsg({ ok: false, text: "Network problem. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  const navBtn = "flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100";
  return (
    <section className={`${card} mt-6 p-4`} aria-label="Attendance calendar">
      <div className="mb-3 flex items-center justify-between">
        {prevHref ? (
          <Link href={prevHref} className={navBtn} aria-label="Previous month">
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </Link>
        ) : (
          <span className={navBtn} />
        )}
        <h2 className="text-sm font-semibold text-navy-900">{label}</h2>
        {nextHref ? (
          <Link href={nextHref} className={navBtn} aria-label="Next month">
            <ChevronRight className="h-5 w-5" aria-hidden />
          </Link>
        ) : (
          <span className={navBtn} />
        )}
      </div>

      {indexMissing ? (
        <p className="text-sm text-amber-900">The calendar needs a one-time database index. Ask your administrator.</p>
      ) : (
        <>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500">
            {["S", "M", "T", "W", "T", "F", "S"].map((w, i) => (
              <span key={i} className="py-1">
                {w}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <span key={`b${i}`} />
            ))}
            {days.map((d) => (
              <button
                key={d.date}
                type="button"
                onClick={() => setSelected(d.date)}
                aria-label={`${d.date}: ${d.holiday ?? LABEL[d.status]}`}
                aria-pressed={selected === d.date}
                className={`flex aspect-square min-h-11 items-center justify-center rounded-lg border text-sm font-medium ${DOT[tone(d)]} ${
                  selected === d.date ? "border-brand-600 ring-2 ring-brand-600" : d.date === todayKey ? "border-navy-900" : "border-transparent"
                }`}
              >
                {Number(d.date.slice(8))}
              </button>
            ))}
          </div>

          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
            {(["PRESENT", "LATE", "ABSENT", "LEAVE", "HOLIDAY", "OFF"] as const).map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <span className={`h-3 w-3 rounded ${DOT[s].split(" ")[0]}`} aria-hidden />
                {LABEL[s]}
              </li>
            ))}
          </ul>

          {day && (
            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm" aria-live="polite">
              <p className="font-semibold text-navy-900">
                {new Date(`${day.date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}
              </p>
              <p className="mt-1 text-slate-700">
                {day.holiday ? `Holiday: ${day.holiday}` : LABEL[day.status]}
                {day.holiday && day.firstIn && " (you worked)"}
                {day.status === "LATE" && day.lateByMinutes > 0 && ` by ${day.lateByMinutes} min`}
                {day.status === "LEAVE" && (day.leavePaid ? " (paid)" : " (unpaid)")}
              </p>
              {day.firstIn && (
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                  <dt className="text-slate-500">Clock in</dt>
                  <dd>{formatIstTime(new Date(day.firstIn))}</dd>
                  <dt className="text-slate-500">Clock out</dt>
                  <dd>{day.lastOut ? formatIstTime(new Date(day.lastOut)) : "Still clocked in"}</dd>
                  {day.seconds > 0 && (
                    <>
                      <dt className="text-slate-500">Worked</dt>
                      <dd>{formatDuration(day.seconds)}</dd>
                    </>
                  )}
                </dl>
              )}
              {day.note && <p className="mt-2 text-xs text-slate-500">{day.note}</p>}
              {day.missedOutcome && (
                <p className={`mt-2 rounded-lg px-3 py-2 text-xs ${day.missedOutcome === "cut" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}>
                  {day.missedOutcome === "warning" && "Forgot to clock out. This is your one warning this month. Next time half a day's pay is cut."}
                  {day.missedOutcome === "cut" && "Forgot to clock out again this month, so half a day's pay is cut."}
                  {day.missedOutcome === "waived" && "Forgot to clock out. HR waived the penalty."}
                </p>
              )}
              {day.fixId && !day.fixPending && (
                <form onSubmit={(e) => sendFix(e, day.fixId!)} className="mt-3 grid gap-2">
                  <label className="text-xs text-slate-600">
                    When did you leave? (IST)
                    <input type="time" name="clockOut" required className={`${input} mt-1`} />
                  </label>
                  <label className="text-xs text-slate-600">
                    Note for HR
                    <input name="note" required minLength={3} maxLength={300} placeholder="e.g. Left at 6:30, forgot to tap" className={`${input} mt-1`} />
                  </label>
                  <button type="submit" disabled={busy} className={btn.primary}>
                    Ask HR to correct it
                  </button>
                  {fixMsg && (
                    <p role={fixMsg.ok ? "status" : "alert"} className={`text-xs ${fixMsg.ok ? "text-emerald-700" : "text-red-700"}`}>
                      {fixMsg.text}
                    </p>
                  )}
                </form>
              )}
              {day.fixPending && <p className="mt-2 text-xs text-slate-600">Your correction is with HR.</p>}
            </div>
          )}
        </>
      )}
    </section>
  );
}
