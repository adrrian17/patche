import { Button } from "@patche/ui/components/button";
import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import { CircleAlertIcon, RotateCwIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Placeholder rows shaped like the list that is loading. */
// A span, so the placeholder stays valid phrasing content inside <output>.
function Bone({ className }: { className: string }) {
  return (
    <span
      className={cn(
        "block animate-pulse bg-slate-200/80 motion-reduce:animate-none",
        className
      )}
    />
  );
}

export function AdminLoading({
  label,
  rows = 4,
}: {
  label: string;
  rows?: number;
}) {
  return (
    <output aria-busy="true" className="flex flex-col">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <span
          className="flex items-center gap-4 border-b border-slate-100 px-5 py-3.5 last:border-0 sm:px-6"
          key={index}
        >
          <Bone className="size-10 shrink-0 rounded-xl" />
          <span className="flex flex-1 flex-col gap-2">
            <Bone className="h-3.5 w-2/5 rounded-full" />
            <Bone className="h-3 w-1/4 rounded-full" />
          </span>
          <Bone className="hidden h-6 w-20 rounded-full sm:block" />
        </span>
      ))}
    </output>
  );
}

export function AdminError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      className="flex flex-col items-center gap-3 px-6 py-12 text-center"
      role="alert"
    >
      <span className="flex size-12 items-center justify-center rounded-2xl bg-red-50 text-red-700">
        <CircleAlertIcon aria-hidden="true" className="size-5" />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-base font-semibold text-slate-900">{message}</p>
        <p className="text-sm leading-6 text-slate-600">
          Revisa tu conexión e inténtalo de nuevo.
        </p>
      </div>
      <Button
        className="rounded-full"
        onClick={() => onRetry()}
        size="sm"
        variant="outline"
      >
        <RotateCwIcon data-icon="inline-start" />
        Reintentar
      </Button>
    </div>
  );
}

export function AdminEmpty({
  action,
  description,
  headingLevel = 3,
  icon: Icon,
  title,
}: {
  action?: ReactNode;
  description: ReactNode;
  /** Use 2 when the surrounding panel has no h2 of its own. */
  headingLevel?: 2 | 3;
  icon: LucideIcon;
  title: string;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="bg-mint text-brand-ink flex size-12 items-center justify-center rounded-2xl">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <Heading className="text-base font-semibold text-slate-900">
          {title}
        </Heading>
        <p className="text-sm leading-6 text-slate-600">{description}</p>
      </div>
      {action}
    </div>
  );
}
