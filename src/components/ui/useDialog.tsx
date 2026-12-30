"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { btn, input } from "./styles";

type Opts = {
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
  /** Ask for a short written reason; the promise then resolves to the text, or null if cancelled. */
  reason?: { label: string; min: number };
};
type Open = Opts & { resolve: (v: { ok: boolean; text: string }) => void };

/** The portal's own confirm and reason dialogs, in place of the browser's confirm() and prompt(). */
export function useDialog(): { ask: (o: Opts) => Promise<boolean>; askReason: (o: Opts) => Promise<string | null>; dialog: ReactNode } {
  const [open, setOpen] = useState<Open | null>(null);
  const [text, setText] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);

  const run = useCallback(
    (o: Opts) =>
      new Promise<{ ok: boolean; text: string }>((resolve) => {
        setText("");
        setOpen({ ...o, resolve });
      }),
    [],
  );
  const ask = useCallback(async (o: Opts) => (await run(o)).ok, [run]);
  const askReason = useCallback(async (o: Opts) => {
    const r = await run(o);
    return r.ok ? r.text.trim() : null;
  }, [run]);

  const close = (ok: boolean) => {
    open?.resolve({ ok, text });
    setOpen(null);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        open.resolve({ ok: false, text: "" });
        setOpen(null);
      }
    };
    window.addEventListener("keydown", onKey);
    boxRef.current?.querySelector<HTMLElement>("textarea, button[data-primary]")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const tooShort = !!open?.reason && text.trim().length < open.reason.min;
  const dialog = open ? (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-900/50 p-4 sm:items-center" onClick={() => close(false)}>
      <div ref={boxRef} role="dialog" aria-modal="true" aria-label={open.title} onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <h2 className="text-base font-semibold text-navy-900">{open.title}</h2>
        {open.message && <p className="mt-2 text-sm text-slate-600">{open.message}</p>}
        {open.reason && (
          <label className="mt-3 block text-sm text-slate-600">
            {open.reason.label}
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={300} className={`${input} mt-1 py-2`} />
          </label>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => close(false)} className={btn.ghost}>
            Cancel
          </button>
          <button type="button" data-primary disabled={tooShort} onClick={() => close(true)} className={open.danger ? btn.danger : btn.primary}>
            {open.confirmLabel ?? "Confirm"}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return { ask, askReason, dialog };
}
