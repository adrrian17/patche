import { cn } from "cn";
import type { ReactNode } from "react";

interface AdminPanelProps {
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  description?: ReactNode;
  /** Lets tables and lists run edge to edge inside the panel. */
  flush?: boolean;
  title?: ReactNode;
  titleId?: string;
}

/** White card on the paper background, the admin's one container. */
export function AdminPanel({
  action,
  children,
  className,
  description,
  flush = false,
  title,
  titleId,
}: AdminPanelProps) {
  return (
    <section
      aria-labelledby={title ? titleId : undefined}
      className={cn(
        "min-w-0 rounded-2xl border border-slate-200/80 bg-white",
        className
      )}
    >
      {title ? (
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6">
          <div className="flex min-w-0 flex-col gap-1">
            <h2
              className="text-lg font-semibold tracking-tight text-slate-900"
              id={titleId}
            >
              {title}
            </h2>
            {description ? (
              <div className="text-sm leading-6 text-slate-600">
                {description}
              </div>
            ) : null}
          </div>
          {action ? <div className="flex shrink-0 gap-2">{action}</div> : null}
        </div>
      ) : null}
      <div className={flush ? "pt-3 pb-1" : "px-5 py-5 sm:px-6"}>
        {children}
      </div>
    </section>
  );
}
