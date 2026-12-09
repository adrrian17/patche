import { StatusPill } from "@/components/status-pill";
import type { StatusTone } from "@/components/status-pill";
import type {
  FulfillmentStatus,
  PaymentStatus,
} from "@/functions/customer-orders";

const paymentStatusCopy: Record<
  PaymentStatus,
  { label: string; tone: StatusTone }
> = {
  canceled: { label: "Pago cancelado", tone: "neutral" },
  failed: { label: "Pago fallido", tone: "danger" },
  pending: { label: "Pago pendiente", tone: "waiting" },
  refund_pending: { label: "Reembolso pendiente", tone: "waiting" },
  refunded: { label: "Reembolsado", tone: "neutral" },
  succeeded: { label: "Pagado", tone: "done" },
};

const fulfillmentStatusCopy: Record<
  FulfillmentStatus,
  { label: string; tone: StatusTone }
> = {
  delivered: { label: "Entregado", tone: "done" },
  shipped: { label: "Enviado", tone: "progress" },
  unfulfilled: { label: "Por preparar", tone: "waiting" },
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <StatusPill {...paymentStatusCopy[status]} />;
}

export function FulfillmentStatusBadge({
  status,
}: {
  status: FulfillmentStatus;
}) {
  return <StatusPill {...fulfillmentStatusCopy[status]} />;
}
