"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogIn, LogOut, Plus, X } from "lucide-react";
import { input } from "@/components/ui/styles";
import { TASK_MIN_WORDS, taskIsEnough, taskWords } from "@/lib/validation/attendance";
import type { TaskItem } from "../types";
import { formatDuration, formatHms, formatIstClock, formatIstLongDate } from "@/lib/time";

type Props = {
  name: string;
  activeSince: string | null; // ISO time of the open session's clock-in, from the server
  activeTasks: TaskItem[]; // the to-do list entered at clock-in
  completedSeconds: number; // sessions already finished today
  serverNow: string; // ISO server time when the page was rendered
};

/**
 * Display only. The official clock-in time and duration are always set by the server;
 * the browser clock is used just to tick the timer, corrected by the server's time.
 */
export function ClockPanel({ name, activeSince, activeTasks, completedSeconds, serverNow }: Props) {
  const router = useRouter();
  const [now, setNow] = useState(() => Date.parse(serverNow));
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // To-do list typed before clocking in, and the finish list answered before clocking out.
  const [todo, setTodo] = useState<string[]>([""]);
  const [done, setDone] = useState<(boolean | null)[]>([]);
  const [extra, setExtra] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    const offset = Date.parse(serverNow) - Date.now();
    setNow(Date.now() + offset);
    const id = setInterval(() => setNow(Date.now() + offset), 1000);
    return () => clearInterval(id);
  }, [serverNow]);

  const working = activeSince !== null;
  const elapsed = working ? Math.max(0, Math.floor((now - Date.parse(activeSince)) / 1000)) : 0;
  const todayTotal = completedSeconds + elapsed;

  const answers = activeTasks.map((_, i) => done[i] ?? null);
  const cleanTodo = todo.map((t) => t.trim()).filter(Boolean);
  const allNotDoneNeedNote = answers.some((a) => a === false) && note.trim().length < 3;
  const ready = working
    ? answers.every((a) => a !== null) && !allNotDoneNeedNote
    : cleanTodo.length > 0 && cleanTodo.every(taskIsEnough);

  async function act() {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(working ? "/api/attendance/clock-out" : "/api/attendance/clock-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(working ? { done: answers, extra, note } : { tasks: cleanTodo }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "Something went wrong. Try again.");
      else {
        setTodo([""]);
        setDone([]);
        setExtra("");
        setNote("");
      }
      startTransition(() => router.refresh());
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const loading = busy || pending;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
      <p className="text-sm text-slate-500">{formatIstLongDate(new Date(now))}</p>
      <p className="mt-1 text-lg font-medium text-navy-900" suppressHydrationWarning>
        {formatIstClock(new Date(now))}
      </p>

      <div className="mt-6 flex items-center gap-2">
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
            working ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${working ? "bg-emerald-500" : "bg-slate-400"}`} />
          {working ? "Working" : "Not clocked in"}
        </span>
        <span className="truncate text-sm text-slate-500">{name}</span>
      </div>

      <p
        className="mt-4 font-mono text-5xl font-semibold tracking-tight text-navy-900 sm:text-6xl"
        aria-live="off"
        suppressHydrationWarning
      >
        {formatHms(elapsed)}
      </p>
      <p className="mt-1 text-sm text-slate-500">{working ? "Current session" : "No active session"}</p>

      {!working && (
        <div className="mt-6">
          <p className="text-sm font-medium text-navy-900">Today&rsquo;s to-do list</p>
          <p className="text-xs text-slate-500">
            Compulsory. Write what you plan to finish today, one task per line, each in at least {TASK_MIN_WORDS} words. For example: &ldquo;Call 5 leads and update the sheet&rdquo;.
          </p>
          <ul className="mt-2 space-y-2">
            {todo.map((t, i) => (
              <li key={i}>
                <div className="flex gap-2">
                  <input
                    value={t}
                    maxLength={200}
                    onChange={(e) => setTodo(todo.map((x, j) => (j === i ? e.target.value : x)))}
                    placeholder={`Task ${i + 1}`}
                    aria-label={`Task ${i + 1}`}
                    className={input}
                  />
                  {todo.length > 1 && (
                    <button type="button" onClick={() => setTodo(todo.filter((_, j) => j !== i))} aria-label={`Remove task ${i + 1}`} className="flex min-h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                </div>
                {t.trim() !== "" && !taskIsEnough(t) && (
                  <p className="mt-1 text-xs text-amber-700">
                    Add more detail: {taskWords(t).length} of {TASK_MIN_WORDS} words{taskWords(t).length >= TASK_MIN_WORDS ? " (use different words)" : ""}.
                  </p>
                )}
              </li>
            ))}
          </ul>
          {todo.length < 20 && (
            <button type="button" onClick={() => setTodo([...todo, ""])} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand-700">
              <Plus className="h-4 w-4" aria-hidden /> Add another task
            </button>
          )}
        </div>
      )}

      {working && (
        <div className="mt-6">
          <p className="text-sm font-medium text-navy-900">Finish list</p>
          <p className="text-xs text-slate-500">Compulsory. Mark each task from this morning, then clock out.</p>
          {activeTasks.length === 0 && <p className="mt-2 text-sm text-slate-500">No to-do list was entered for this session.</p>}
          <ul className="mt-2 space-y-2">
            {activeTasks.map((t, i) => (
              <li key={i} className="rounded-lg border border-slate-200 p-3">
                <p className="text-sm text-navy-900">{t.text}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {[true, false].map((v) => (
                    <button
                      key={String(v)}
                      type="button"
                      aria-pressed={answers[i] === v}
                      onClick={() => setDone(answers.map((a, j) => (j === i ? v : a)))}
                      className={`min-h-11 rounded-lg border text-sm font-medium ${
                        answers[i] === v
                          ? v
                            ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                            : "border-red-600 bg-red-50 text-red-800"
                          : "border-slate-300 bg-white text-slate-600"
                      }`}
                    >
                      {v ? "Done" : "Not done"}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <label className="mt-3 block text-sm text-slate-600">
            Extra work you did that was not on the list (optional)
            <textarea value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={500} rows={2} className={`${input} mt-1 py-2`} />
          </label>
          <label className="mt-3 block text-sm text-slate-600">
            Note for the admin{answers.some((a) => a === false) ? " (required, say why something is not done)" : " (optional)"}
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={3} className={`${input} mt-1 py-2`} />
          </label>
        </div>
      )}

      <button
        type="button"
        onClick={act}
        disabled={loading || !ready}
        className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-base font-semibold text-white transition-colors disabled:opacity-60 ${
          working ? "bg-red-700 hover:bg-red-800" : "bg-brand-600 hover:bg-brand-700"
        }`}
      >
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
        ) : working ? (
          <LogOut className="h-5 w-5" aria-hidden />
        ) : (
          <LogIn className="h-5 w-5" aria-hidden />
        )}
        {working ? "Clock out" : "Clock in"}
      </button>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-6 border-t border-slate-200 pt-4">
        <p className="text-sm text-slate-500">Today&rsquo;s total</p>
        <p className="text-xl font-semibold text-navy-900" suppressHydrationWarning>
          {formatDuration(todayTotal)}
        </p>
      </div>
    </section>
  );
}
