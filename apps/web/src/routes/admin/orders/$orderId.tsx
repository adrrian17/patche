import { Button, buttonVariants } from "@patche/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@patche/ui/components/table";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { cn } from "cn";
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  PackageIcon,
  ExternalLinkIcon,
  MailIcon,
  PackageCheckIcon,
  RotateCcwIcon,
  TruckIcon,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminPanel } from "@/components/admin/panel";
import { AdminError, AdminLoading } from "@/components/admin/query-state";
import { StatusBadge } from "@/components/admin/status-badge";
import {
  getAdminOrder,
  updateOrderFulfillment,
} from "@/functions/admin-orders";
import { createDownloadUrl } from "@/functions/create-download-url";
import { refundOrder } from "@/functions/refund-order";
import { errorMessage } from "@/lib/errors";
import { formatMoney, formatOrderReference } from "@/lib/format";

function OrderProgress({
  fulfillmentStatus,
  hasPhysicalItems,
  paymentStatus,
}: {
  fulfillmentStatus: string;
  hasPhysicalItems: boolean;
  paymentStatus: string;
}) {
  const paid = ["succeeded", "refund_pending", "refunded"].includes(
    paymentStatus
  );

  if (!paid) {
    return null;
  }

  const shipping = {
    done: fulfillmentStatus === "shipped" || fulfillmentStatus === "delivered",
    label: "Envío",
  };

  // Digital-only Orders are delivered on payment, with nothing to ship.
  const steps = [
    { done: true, label: "Pago" },
    ...(hasPhysicalItems ? [shipping] : []),
    { done: fulfillmentStatus === "delivered", label: "Entrega" },
  ];

  const nextIndex = steps.findIndex((step) => !step.done);

  return (
    <ol
      aria-label="Avance de la orden"
      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 sm:px-6"
    >
      {steps.map((step, index) => (
        <li
          className="flex min-w-0 items-center gap-2 sm:flex-1 sm:gap-3 sm:last:flex-none"
          key={step.label}
        >
          <span
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
              step.done && "bg-brand-ink text-white",
              !step.done &&
                index === nextIndex &&
                "border-brand text-brand-ink border-2 bg-white",
              !step.done &&
                index !== nextIndex &&
                "border border-slate-300 bg-white text-slate-500"
            )}
          >
            {step.done ? (
              <CheckIcon aria-hidden="true" className="size-4" />
            ) : (
              index + 1
            )}
          </span>
          <span
            className={cn(
              "text-sm whitespace-nowrap",
              step.done || index === nextIndex
                ? "font-semibold text-slate-900"
                : "text-slate-600"
            )}
          >
            {step.label}
            <span className="sr-only">
              {step.done ? " (hecho)" : " (pendiente)"}
            </span>
          </span>
          {index < steps.length - 1 ? (
            <span
              aria-hidden="true"
              className={cn(
                "hidden h-0.5 min-w-6 flex-1 rounded-full sm:block",
                steps[index + 1].done ? "bg-brand" : "bg-slate-200"
              )}
            />
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function CopyButton({ label, value }: { label: string; value: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copiado");
    } catch {
      toast.error("No se pudo copiar");
    }
  }

  return (
    <Button
      aria-label={label}
      className="-mt-1 shrink-0 text-slate-500 hover:text-slate-900"
      onClick={copy}
      size="icon-sm"
      variant="ghost"
    >
      <CopyIcon />
    </Button>
  );
}

async function downloadGrant(grantId: string): Promise<void> {
  try {
    const result = await createDownloadUrl({ data: { grantId } });
    window.open(result.url, "_blank", "noopener,noreferrer");
  } catch (error) {
    toast.error(
      errorMessage(
        error instanceof Error ? error : null,
        "No se pudo generar la descarga"
      )
    );
  }
}

function OrderItemsPanel({ data }: { data: AdminOrder }) {
  const itemCount = data.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <AdminPanel
      description={itemCount === 1 ? "1 artículo" : `${itemCount} artículos`}
      flush
      title="Artículos"
      titleId="order-items-title"
    >
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Artículo</TableHead>
            <TableHead className="hidden text-right sm:table-cell">
              Cantidad
            </TableHead>
            <TableHead className="hidden text-right sm:table-cell">
              Precio
            </TableHead>
            <TableHead className="text-right">Importe</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.items.map((item) => {
            const grant = data.grants.find(
              (candidate) => candidate.orderItemId === item.id
            );

            return (
              <TableRow className="hover:bg-transparent" key={item.id}>
                <TableCell className="whitespace-normal">
                  <div className="flex gap-3">
                    {item.image ? (
                      <img
                        alt=""
                        className="size-12 shrink-0 rounded-xl bg-slate-100 object-cover"
                        src={item.image.url}
                      />
                    ) : (
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                        <PackageIcon aria-hidden="true" className="size-5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      {item.productId ? (
                        <Link
                          className="hover:text-brand-ink focus-visible:outline-brand rounded-sm font-semibold text-slate-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                          params={{ productId: item.productId }}
                          to="/admin/products/$productId"
                        >
                          {item.productName}
                        </Link>
                      ) : (
                        <span className="font-semibold text-slate-900">
                          {item.productName}
                        </span>
                      )}
                      <span className="block text-sm text-slate-600">
                        {item.variantName} ·{" "}
                        {item.kind === "digital" ? "Digital" : "Físico"}
                      </span>
                      <span className="block text-sm text-slate-600 tabular-nums sm:hidden">
                        {item.quantity} × {formatMoney(item.unitAmount)}
                      </span>
                      {grant && !grant.revokedAt && (
                        <Button
                          className="text-brand-ink mt-1.5 h-8! px-0! hover:bg-transparent hover:underline"
                          onClick={() => downloadGrant(grant.id)}
                          size="sm"
                          variant="ghost"
                        >
                          <DownloadIcon data-icon="inline-start" />
                          Descargar
                        </Button>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="hidden text-right tabular-nums sm:table-cell">
                  {item.quantity}
                </TableCell>
                <TableCell className="hidden text-right tabular-nums sm:table-cell">
                  {formatMoney(item.unitAmount)}
                </TableCell>
                <TableCell className="text-right align-top font-semibold text-slate-900 tabular-nums sm:align-middle">
                  {formatMoney(item.unitAmount * item.quantity)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <dl className="mx-5 mt-1 mb-4 flex flex-col gap-2 rounded-xl bg-slate-50 px-4 py-4 text-sm sm:mx-6">
        <div className="flex justify-between gap-4">
          <dt className="text-slate-600">Subtotal</dt>
          <dd className="tabular-nums">
            {formatMoney(data.order.subtotalAmount)}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-slate-600">Envío</dt>
          <dd className="tabular-nums">
            {data.order.shippingAmount
              ? formatMoney(data.order.shippingAmount)
              : "Gratis"}
          </dd>
        </div>
        <div className="mt-1 flex justify-between gap-4 border-t border-slate-200 pt-3 text-base font-semibold text-slate-900">
          <dt>Total</dt>
          <dd className="tabular-nums">
            {formatMoney(data.order.totalAmount)}
          </dd>
        </div>
      </dl>
    </AdminPanel>
  );
}

function OrderSidebar({
  data,
  onRefund,
}: {
  data: AdminOrder;
  onRefund: () => Promise<void>;
}) {
  const address = data.order.shippingAddress;

  return (
    <div className="flex flex-col gap-6">
      <AdminPanel title="Cliente" titleId="order-customer-title">
        <p className="font-semibold text-slate-900">{data.customerName}</p>
        <a
          className="hover:text-brand-ink focus-visible:outline-brand mt-1 inline-flex max-w-full items-center gap-1.5 rounded-sm text-sm break-all text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2"
          href={`mailto:${data.customerEmail}`}
        >
          <MailIcon aria-hidden="true" className="size-4 shrink-0" />
          {data.customerEmail}
        </a>
      </AdminPanel>
      <AdminPanel title="Envío" titleId="order-shipping-title">
        {address ? (
          <address className="text-sm leading-6 text-slate-600 not-italic">
            <span className="font-semibold text-slate-900">
              {data.order.shippingName ?? data.customerName}
            </span>
            <br />
            {address.line1}
            <br />
            {address.line2 && (
              <>
                {address.line2}
                <br />
              </>
            )}
            {address.postalCode} {address.city}, {address.state}
            <br />
            {address.country}
          </address>
        ) : (
          <p className="text-sm text-slate-600">
            Solo artículos digitales, sin envío.
          </p>
        )}
      </AdminPanel>
      <AdminPanel title="Pago en Stripe" titleId="order-stripe-title">
        <dl className="flex flex-col gap-3 text-sm">
          <div className="flex flex-col gap-0.5">
            <dt className="text-slate-600">Sesión de checkout</dt>
            <dd className="flex items-start gap-2">
              <span className="min-w-0 truncate text-slate-900">
                {data.order.stripeCheckoutSessionId}
              </span>
              <CopyButton
                label="Copiar sesión de checkout"
                value={data.order.stripeCheckoutSessionId}
              />
            </dd>
          </div>
          {data.order.stripePaymentIntentId && (
            <div className="flex flex-col gap-0.5">
              <dt className="text-slate-600">Pago</dt>
              <dd className="flex items-start gap-2">
                <span className="min-w-0 truncate text-slate-900">
                  {data.order.stripePaymentIntentId}
                </span>
                <CopyButton
                  label="Copiar pago"
                  value={data.order.stripePaymentIntentId}
                />
              </dd>
            </div>
          )}
        </dl>
        {data.order.stripePaymentIntentId && (
          <a
            className={buttonVariants({
              className: "mt-4 w-full",
              variant: "outline",
            })}
            data-size="default"
            data-variant="outline"
            href={`https://dashboard.stripe.com/test/payment_intents/${data.order.stripePaymentIntentId}`}
            rel="noopener"
            target="_blank"
          >
            <ExternalLinkIcon data-icon="inline-start" />
            Ver en Stripe
          </a>
        )}
        {data.order.paymentStatus === "succeeded" && (
          <ConfirmDialog
            confirmLabel="Reembolsar"
            description={`Stripe devolverá ${formatMoney(data.order.totalAmount)} a ${data.customerName}. No se puede deshacer.`}
            onConfirm={onRefund}
            pendingLabel="Solicitando…"
            title="¿Reembolsar la orden completa?"
            trigger={
              <Button
                className="mt-2 w-full text-red-700 hover:bg-red-50 hover:text-red-700"
                variant="ghost"
              />
            }
          >
            <RotateCcwIcon data-icon="inline-start" />
            Reembolso total
          </ConfirmDialog>
        )}
      </AdminPanel>
    </div>
  );
}

function OrderDetailPage() {
  const { orderId } = Route.useParams();
  const queryClient = useQueryClient();

  const orderQuery = useQuery({
    queryFn: () => getAdminOrder({ data: { id: orderId } }),
    queryKey: ["admin", "orders", orderId],
  });

  const { data } = orderQuery;

  if (orderQuery.isPending) {
    return (
      <>
        <AdminPageHeader back={backToOrders} title="Orden" />
        <AdminPanel flush>
          <AdminLoading label="Cargando orden" rows={3} />
        </AdminPanel>
      </>
    );
  }

  if (orderQuery.isError || !data) {
    return (
      <>
        <AdminPageHeader back={backToOrders} title="Orden no disponible" />
        <AdminPanel>
          <AdminError
            message="No se pudo encontrar o cargar la orden."
            onRetry={() => orderQuery.refetch()}
          />
        </AdminPanel>
      </>
    );
  }

  async function setFulfillment(status: "delivered" | "shipped") {
    try {
      await updateOrderFulfillment({ data: { id: orderId, status } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
      ]);
      toast.success(
        status === "shipped"
          ? "Orden marcada como enviada"
          : "Orden marcada como entregada"
      );
    } catch (error) {
      toast.error(
        errorMessage(
          error instanceof Error ? error : null,
          "No se pudo actualizar la orden"
        )
      );
    }
  }

  async function refund() {
    try {
      await refundOrder({ data: { orderId } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
      ]);
      toast.success("Reembolso solicitado a Stripe");
    } catch (error) {
      toast.error(
        errorMessage(
          error instanceof Error ? error : null,
          "No se pudo solicitar el reembolso"
        )
      );
    }
  }

  return (
    <>
      <AdminPageHeader
        actions={
          <>
            {data.order.fulfillmentStatus === "unfulfilled" && (
              <Button onClick={() => setFulfillment("shipped")}>
                <TruckIcon data-icon="inline-start" />
                Marcar enviada
              </Button>
            )}
            {data.order.fulfillmentStatus === "shipped" && (
              <Button onClick={() => setFulfillment("delivered")}>
                <PackageCheckIcon data-icon="inline-start" />
                Marcar entregada
              </Button>
            )}
          </>
        }
        back={backToOrders}
        meta={
          <span className="flex gap-1.5">
            <StatusBadge status={data.order.paymentStatus} />
            <StatusBadge status={data.order.fulfillmentStatus} />
          </span>
        }
        title={`Orden ${formatOrderReference(data.order.id)}`}
      />
      <OrderProgress
        fulfillmentStatus={data.order.fulfillmentStatus}
        hasPhysicalItems={data.items.some((item) => item.kind === "physical")}
        paymentStatus={data.order.paymentStatus}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <OrderItemsPanel data={data} />
        <OrderSidebar data={data} onRefund={refund} />
      </div>
    </>
  );
}

const backToOrders = { label: "Órdenes", to: "/admin/orders" } as const;

type AdminOrder = Awaited<ReturnType<typeof getAdminOrder>>;

export const Route = createFileRoute("/admin/orders/$orderId")({
  component: OrderDetailPage,
});
