import { cn } from "cn";

export type StatusTone = "danger" | "done" | "neutral" | "progress" | "waiting";

const toneStyles = {
  danger: "bg-red-50 text-red-700 ring-red-200",
  done: "bg-mint text-brand-ink ring-brand/30",
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
  progress: "bg-sky-50 text-sky-800 ring-sky-200",
  waiting: "bg-amber-50 text-amber-800 ring-amber-200",
} satisfies Record<StatusTone, string>;

export function StatusPill({
  className,
  label,
  tone,
}: {
  className?: string;
  label: string;
  tone: StatusTone;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset",
        toneStyles[tone],
        className
      )}
    >
      {label}
    </span>
  );
}
