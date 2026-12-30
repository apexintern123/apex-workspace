/** A closed month: the figures are frozen, so later salary or attendance changes can't alter what was paid. */
import type { PayrollRow } from "./compute";

export const PAY_MODES = ["bank", "upi", "cash"] as const;
export type PayMode = (typeof PAY_MODES)[number];
export const PAY_MODE_LABEL: Record<PayMode, string> = { bank: "Bank transfer", upi: "UPI", cash: "Cash" };

export type PaidInfo = { date: string; mode: PayMode; byName: string };

export type PayrollRun = {
  month: string;
  closedAt: string | null;
  closedByName: string;
  rows: PayrollRow[];
  paid: Record<string, PaidInfo>;
  /** When each person's slip was emailed (ISO time), by uid. */
  emailed?: Record<string, string>;
};
