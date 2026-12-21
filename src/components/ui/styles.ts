// Shared class names. Every tappable control is at least 44px tall (min-h-11) for phones.
const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors disabled:opacity-50";

export const btn = {
  primary: `${base} bg-brand-600 text-white hover:bg-brand-700`,
  ghost: `${base} border border-slate-300 bg-white text-slate-700 hover:border-brand-200 hover:bg-brand-50`,
  danger: `${base} bg-red-700 text-white hover:bg-red-800`,
  plain: `${base} text-slate-600 hover:bg-brand-50 hover:text-brand-700`,
};

// 16px text stops iPhones zooming into the field on focus.
export const input =
  "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-navy-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/25";

export const card = "rounded-xl border border-slate-200 bg-white";
