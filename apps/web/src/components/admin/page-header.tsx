import { Link } from "@tanstack/react-router";
import type { LinkProps } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";
import type { ReactNode } from "react";

interface AdminPageHeaderProps {
  actions?: ReactNode;
  back?: { label: string; to: LinkProps["to"] };
  meta?: ReactNode;
  title: ReactNode;
}

export function AdminPageHeader({
  actions,
  back,
  meta,
  title,
}: AdminPageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-2">
        {back ? (
          <Link
            className="hover:text-brand-ink focus-visible:outline-brand -ml-0.5 inline-flex w-fit items-center gap-1.5 rounded-sm text-sm font-medium text-slate-600 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            to={back.to}
          >
            <ArrowLeftIcon aria-hidden="true" className="size-4" />
            {back.label}
          </Link>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
            {title}
          </h1>
          {meta}
        </div>
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>
      ) : null}
    </header>
  );
}
