import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@patche/ui/components/table";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRightIcon, ReceiptTextIcon, SearchXIcon } from "lucide-react";
import { useState } from "react";

import { AdminListToolbar } from "@/components/admin/list-toolbar";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminPanel } from "@/components/admin/panel";
import {
  AdminEmpty,
  AdminError,
  AdminLoading,
} from "@/components/admin/query-state";
import { QuietStatus, StatusBadge } from "@/components/admin/status-badge";
import { listAdminOrders } from "@/functions/admin-orders";
import { formatDate, formatMoney, formatOrderReference } from "@/lib/format";

type OrderListItem = Awaited<ReturnType<typeof listAdminOrders>>[number];

function isUnpaid(paymentStatus: string) {
  return ["canceled", "failed", "pending"].includes(paymentStatus);
}

const views = [
  { label: "Todas", matches: () => true, value: "all" },
  {
    label: "Por preparar",
    matches: (item: OrderListItem) =>
      item.paymentStatus === "succeeded" &&
      item.fulfillmentStatus === "unfulfilled",
    value: "unfulfilled",
  },
  {
    label: "Enviadas",
    matches: (item: OrderListItem) => item.fulfillmentStatus === "shipped",
    value: "shipped",
  },
  {
    label: "Entregadas",
    matches: (item: OrderListItem) => item.fulfillmentStatus === "delivered",
    value: "delivered",
  },
  {
    label: "Sin pagar",
    matches: (item: OrderListItem) => isUnpaid(item.paymentStatus),
    value: "unpaid",
  },
] as const;

// An unpaid Order has nothing to prepare yet, so its delivery state stays blank.
// Paid is the normal case, so it reads as quiet text and the exceptions stand out.
function PaymentCell({ status }: { status: string }) {
  return status === "succeeded" ? (
    <QuietStatus label="Pagado" />
  ) : (
    <StatusBadge status={status} />
  );
}

function FulfillmentCell({ item }: { item: OrderListItem }) {
  if (isUnpaid(item.paymentStatus)) {
    return <span className="text-sm text-slate-500">Sin entrega</span>;
  }

  return <StatusBadge status={item.fulfillmentStatus} />;
}

function matchesQuery(item: OrderListItem, needle: string) {
  if (!needle) {
    return true;
  }

  return [
    item.customerName,
    item.customerEmail,
    item.id,
    formatOrderReference(item.id),
  ]
    .join(" ")
    .toLowerCase()
    .includes(needle);
}

type View = (typeof views)[number]["value"];

function OrdersTable({ orders }: { orders: OrderListItem[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hidden hover:bg-transparent sm:table-row">
          <TableHead>Orden</TableHead>
          <TableHead className="hidden md:table-cell">Cliente</TableHead>
          <TableHead className="hidden sm:table-cell">Pago</TableHead>
          <TableHead className="hidden sm:table-cell">Entrega</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead className="w-8">
            <span className="sr-only">Abrir</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((item) => (
          <TableRow
            className="group/row relative hover:bg-slate-50"
            key={item.id}
          >
            <TableCell>
              <Link
                className="focus-visible:outline-brand font-semibold text-slate-900 after:absolute after:inset-0 focus-visible:outline-2 focus-visible:-outline-offset-2"
                params={{ orderId: item.id }}
                to="/admin/orders/$orderId"
              >
                {formatOrderReference(item.id)}
                <span className="sr-only"> de {item.customerName}</span>
              </Link>
              <span className="block text-sm text-slate-900 md:hidden">
                {item.customerName}
              </span>
              <span className="block text-sm text-slate-600">
                {formatDate(item.createdAt)}
              </span>
              <span className="mt-1.5 flex flex-wrap items-center gap-1.5 sm:hidden">
                <PaymentCell status={item.paymentStatus} />
                {isUnpaid(item.paymentStatus) ? null : (
                  <StatusBadge status={item.fulfillmentStatus} />
                )}
              </span>
            </TableCell>
            <TableCell className="hidden md:table-cell">
              <span className="font-medium text-slate-900">
                {item.customerName}
              </span>
              <span className="block text-sm text-slate-600">
                {item.customerEmail}
              </span>
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              <PaymentCell status={item.paymentStatus} />
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              <FulfillmentCell item={item} />
            </TableCell>
            <TableCell className="text-right align-top font-semibold text-slate-900 tabular-nums sm:align-middle">
              {formatMoney(item.totalAmount)}
            </TableCell>
            <TableCell className="w-8 pl-0 align-top sm:align-middle">
              <ChevronRightIcon
                aria-hidden="true"
                className="size-4 text-slate-400 transition-transform group-hover/row:translate-x-0.5 group-hover/row:text-slate-900 motion-reduce:transition-none"
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function OrdersPage() {
  const [view, setView] = useState<View>("all");
  const [query, setQuery] = useState("");

  const orders = useQuery({
    queryFn: () => listAdminOrders(),
    queryKey: ["admin", "orders"],
  });

  const all = orders.data ?? [];
  const needle = query.trim().toLowerCase();
  const activeView = views.find((item) => item.value === view) ?? views[0];

  const visible = all.filter(
    (item) => activeView.matches(item) && matchesQuery(item, needle)
  );

  return (
    <>
      <AdminPageHeader title="Órdenes" />
      <AdminPanel flush>
        {orders.isError ? null : (
          <AdminListToolbar
            disabled={!orders.isSuccess}
            filterLabel="Filtrar órdenes"
            filters={views.map((item) => ({
              count: orders.isSuccess
                ? all.filter(item.matches).length
                : undefined,
              label: item.label,
              value: item.value,
            }))}
            onFilterChange={setView}
            onQueryChange={setQuery}
            query={query}
            searchLabel="Buscar órdenes"
            searchPlaceholder="Cliente, correo o número"
            value={view}
          />
        )}
        {orders.isPending && <AdminLoading label="Cargando órdenes" rows={6} />}
        {orders.isError && (
          <AdminError
            message="No se pudieron cargar las órdenes."
            onRetry={() => orders.refetch()}
          />
        )}
        {orders.isSuccess && all.length === 0 && (
          <AdminEmpty
            description="Las órdenes aparecerán cuando Stripe confirme un checkout."
            icon={ReceiptTextIcon}
            headingLevel={2}
            title="Aún no hay órdenes"
          />
        )}
        {orders.isSuccess && all.length > 0 && visible.length === 0 && (
          <AdminEmpty
            description="Prueba con otro filtro o con otra búsqueda."
            icon={SearchXIcon}
            headingLevel={2}
            title="Ninguna orden coincide"
          />
        )}
        {visible.length > 0 && <OrdersTable orders={visible} />}
      </AdminPanel>
    </>
  );
}

export const Route = createFileRoute("/admin/orders/")({
  component: OrdersPage,
});
