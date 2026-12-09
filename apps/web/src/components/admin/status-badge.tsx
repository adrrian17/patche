import { StatusPill } from "@/components/status-pill";
import type { StatusTone } from "@/components/status-pill";

const statuses = new Map<string, { label: string; tone: StatusTone }>([
  ["active", { label: "Activo", tone: "done" }],
  ["archived", { label: "Archivado", tone: "neutral" }],
  ["canceled", { label: "Cancelado", tone: "neutral" }],
  ["delivered", { label: "Entregado", tone: "done" }],
  ["draft", { label: "Borrador", tone: "waiting" }],
  ["failed", { label: "Fallido", tone: "danger" }],
  ["pending", { label: "Pendiente", tone: "waiting" }],
  ["refund_pending", { label: "Reembolso pendiente", tone: "waiting" }],
  ["refunded", { label: "Reembolsado", tone: "neutral" }],
  ["shipped", { label: "Enviado", tone: "progress" }],
  ["succeeded", { label: "Pagado", tone: "done" }],
  ["unfulfilled", { label: "Por preparar", tone: "neutral" }],
]);

export function StatusBadge({
  className,
  status,
}: {
  className?: string;
  status: string;
}) {
  const { label, tone } = statuses.get(status) ?? {
    label: status,
    tone: "neutral" as const,
  };

  return <StatusPill className={className} label={label} tone={tone} />;
}

/** Normal states read as quiet text with a dot; only exceptions get a pill. */
export function QuietStatus({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap text-slate-600">
      <span aria-hidden="true" className="bg-brand size-1.5 rounded-full" />
      {label}
    </span>
  );
}
