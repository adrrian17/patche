import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { LinkProps } from "@tanstack/react-router";
import {
  BanknoteIcon,
  ChevronRightIcon,
  PackageCheckIcon,
  ReceiptTextIcon,
  TriangleAlertIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminPanel } from "@/components/admin/panel";
import {
  AdminEmpty,
  AdminError,
  AdminLoading,
} from "@/components/admin/query-state";
import { StatusBadge } from "@/components/admin/status-badge";
import { StatusPill } from "@/components/status-pill";
import { getAdminDashboard } from "@/functions/admin-dashboard";
import { listAdminOrders } from "@/functions/admin-orders";
import {
  formatMoney,
  formatOrderReference,
  formatRoundMoney,
  formatShortDay,
} from "@/lib/format";

const recentOrderCount = 5;

// Both "today" figures share the admin's local midnight, so they always agree.
function todayFigures(
  orders: { createdAt: Date; paymentStatus: string; totalAmount: number }[]
) {
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);

  const today = orders.filter((item) => new Date(item.createdAt) >= midnight);

  return {
    count: today.length,
    sales: today
      .filter((item) => item.paymentStatus === "succeeded")
      .reduce((sum, item) => sum + item.totalAmount, 0),
  };
}

function Metric({ icon: Icon, label, to, tone, value }: MetricProps) {
  return (
    <Link
      className="group focus-visible:outline-brand flex items-center gap-4 bg-white px-4 py-4 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-5 md:py-5"
      to={to}
    >
      <span
        className={
          tone === "alert"
            ? "hidden size-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-800 xl:flex"
            : "bg-mint text-brand-ink hidden size-11 shrink-0 items-center justify-center rounded-2xl xl:flex"
        }
      >
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm text-slate-600">{label}</span>
        <span className="font-display truncate text-2xl leading-tight font-bold text-slate-900 tabular-nums md:text-3xl">
          {value ?? "–"}
        </span>
      </span>
      <ChevronRightIcon
        aria-hidden="true"
        className="size-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
      />
    </Link>
  );
}

function RecentOrders() {
  const orders = useQuery({
    queryFn: () => listAdminOrders(),
    queryKey: ["admin", "orders"],
  });

  return (
    <AdminPanel
      action={
        <Link
          className="text-brand-ink focus-visible:outline-brand rounded-sm text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
          to="/admin/orders"
        >
          Ver todas
        </Link>
      }
      flush
      title="Órdenes recientes"
      titleId="recent-orders-title"
    >
      {orders.isPending && <AdminLoading label="Cargando órdenes" rows={3} />}
      {orders.isError && (
        <AdminError
          message="No se pudieron cargar las órdenes."
          onRetry={() => orders.refetch()}
        />
      )}
      {orders.isSuccess && orders.data.length === 0 && (
        <AdminEmpty
          description="Aparecerán aquí en cuanto Stripe confirme el primer pago."
          icon={ReceiptTextIcon}
          title="Aún no hay órdenes"
        />
      )}
      {orders.isSuccess && orders.data.length > 0 && (
        <ul className="flex flex-col">
          {orders.data.slice(0, recentOrderCount).map((item) => (
            <li
              className="border-b border-slate-100 last:border-0"
              key={item.id}
            >
              <Link
                className="focus-visible:outline-brand flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-6"
                params={{ orderId: item.id }}
                to="/admin/orders/$orderId"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate font-semibold text-slate-900">
                    {item.customerName}
                  </span>
                  <span className="truncate text-sm text-slate-600">
                    {formatOrderReference(item.id)} ·{" "}
                    {formatShortDay(item.createdAt)}
                  </span>
                </span>
                <span className="hidden sm:flex">
                  <StatusBadge
                    status={
                      item.paymentStatus === "succeeded"
                        ? item.fulfillmentStatus
                        : item.paymentStatus
                    }
                  />
                </span>
                <span className="w-24 text-right font-semibold text-slate-900 tabular-nums">
                  {formatMoney(item.totalAmount)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AdminPanel>
  );
}

function AdminDashboardPage() {
  const { session } = Route.useRouteContext();

  const dashboard = useQuery({
    queryFn: () => getAdminDashboard(),
    queryKey: ["admin", "dashboard"],
  });

  const orders = useQuery({
    queryFn: () => listAdminOrders(),
    queryKey: ["admin", "orders"],
  });

  const [firstName] = session.user.name.split(" ");
  const today = orders.isSuccess ? todayFigures(orders.data) : undefined;

  // Same rule as the "Por preparar" filter on Órdenes: paid and not yet shipped.
  const toPrepare = orders.data?.filter(
    (item) =>
      item.paymentStatus === "succeeded" &&
      item.fulfillmentStatus === "unfulfilled"
  ).length;

  return (
    <>
      <AdminPageHeader title={`Hola, ${firstName}`} />
      <section
        aria-label="Indicadores"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100 lg:grid-cols-4"
      >
        <Metric
          icon={BanknoteIcon}
          label="Ventas de hoy"
          to="/admin/orders"
          value={today ? formatRoundMoney(today.sales) : undefined}
        />
        <Metric
          icon={ReceiptTextIcon}
          label="Órdenes de hoy"
          to="/admin/orders"
          value={today?.count}
        />
        <Metric
          icon={PackageCheckIcon}
          label="Por preparar"
          to="/admin/orders"
          value={toPrepare}
        />
        <Metric
          icon={TriangleAlertIcon}
          label="Stock bajo"
          to="/admin/inventory"
          tone={dashboard.data?.lowStockVariants.length ? "alert" : "calm"}
          value={dashboard.data?.lowStockVariants.length}
        />
      </section>
      {dashboard.isError && (
        <AdminPanel>
          <AdminError
            message="No se pudieron cargar los indicadores."
            onRetry={() => dashboard.refetch()}
          />
        </AdminPanel>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
        <RecentOrders />
        <AdminPanel
          description="Variantes físicas en o por debajo de su umbral."
          flush
          title="Stock que pide atención"
          titleId="low-stock-title"
        >
          {dashboard.isPending && (
            <AdminLoading label="Cargando existencias" rows={3} />
          )}
          {dashboard.isSuccess &&
            (dashboard.data.lowStockVariants.length ? (
              <ul aria-labelledby="low-stock-title" className="flex flex-col">
                {dashboard.data.lowStockVariants.map((item) => (
                  <li
                    className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5 last:border-0 sm:px-6"
                    key={item.id}
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate font-semibold text-slate-900">
                        {item.productName}
                      </span>
                      <span className="truncate text-sm text-slate-600">
                        {item.variantName} · mínimo {item.lowStockThreshold}
                      </span>
                    </span>
                    <StatusPill
                      label={
                        item.stock === 0 ? "Agotado" : `Quedan ${item.stock}`
                      }
                      tone={item.stock === 0 ? "danger" : "waiting"}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <AdminEmpty
                description="Ninguna variante física está por debajo de su umbral."
                icon={PackageCheckIcon}
                title="Inventario en orden"
              />
            ))}
        </AdminPanel>
      </div>
    </>
  );
}

export const Route = createFileRoute("/admin/")({
  component: AdminDashboardPage,
});

interface MetricProps {
  icon: LucideIcon;
  label: string;
  to: LinkProps["to"];
  tone?: "alert" | "calm";
  value: number | string | undefined;
}
