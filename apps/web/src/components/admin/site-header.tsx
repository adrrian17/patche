import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@patche/ui/components/breadcrumb";
import { SidebarTrigger } from "@patche/ui/components/sidebar";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRightIcon } from "lucide-react";

import { adminLinks, isAdminLinkActive } from "@/components/admin/nav-links";

export function SiteHeader() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  const current = adminLinks.find((link) =>
    isAdminLinkActive(pathname, link.to)
  );

  const isRoot = current?.to === "/admin";
  const isDetail = Boolean(current && !isRoot && pathname !== current.to);

  return (
    <header className="bg-paper/90 sticky top-0 z-10 flex h-14 shrink-0 items-center border-b border-slate-200/80 backdrop-blur md:rounded-t-2xl">
      <div className="flex w-full items-center gap-2 px-3 sm:px-4 lg:px-6">
        <SidebarTrigger className="size-9 rounded-full text-slate-600 hover:bg-white hover:text-slate-900" />
        <span aria-hidden="true" className="mx-1 h-4 w-px bg-slate-200" />
        <Breadcrumb className="min-w-0 flex-1">
          <BreadcrumbList className="text-slate-600">
            <BreadcrumbItem>
              {isRoot ? (
                <BreadcrumbPage className="font-medium text-slate-900">
                  Inicio
                </BreadcrumbPage>
              ) : (
                <BreadcrumbLink
                  className="hover:text-brand-ink"
                  render={<Link to="/admin" />}
                >
                  Inicio
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
            {current && !isRoot ? (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  {isDetail ? (
                    <BreadcrumbLink
                      className="hover:text-brand-ink"
                      render={<Link to={current.to} />}
                    >
                      {current.label}
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage className="font-medium text-slate-900">
                      {current.label}
                    </BreadcrumbPage>
                  )}
                </BreadcrumbItem>
              </>
            ) : null}
          </BreadcrumbList>
        </Breadcrumb>
        <a
          className="focus-visible:outline-brand bg-brand-ink inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#00665b] focus-visible:outline-2 focus-visible:outline-offset-2"
          href="/"
          rel="noopener"
          target="_blank"
        >
          Ver tienda
          <ArrowUpRightIcon aria-hidden="true" className="size-4" />
          <span className="sr-only">(se abre en otra pestaña)</span>
        </a>
      </div>
    </header>
  );
}
