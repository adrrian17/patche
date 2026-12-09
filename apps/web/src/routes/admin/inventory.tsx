import { Button } from "@patche/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@patche/ui/components/table";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import { BoxesIcon, HistoryIcon, SearchXIcon } from "lucide-react";
import { useState } from "react";

import { AdminListToolbar } from "@/components/admin/list-toolbar";
import { NewMovementDialog } from "@/components/admin/new-movement-dialog";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminPanel } from "@/components/admin/panel";
import {
  AdminEmpty,
  AdminError,
  AdminLoading,
} from "@/components/admin/query-state";
import { QuietStatus } from "@/components/admin/status-badge";
import { StatusPill } from "@/components/status-pill";
import { listInventory } from "@/functions/inventory";
import { formatDate } from "@/lib/format";
import { movementReasonLabels } from "@/lib/labels";

type InventoryData = Awaited<ReturnType<typeof listInventory>>;

function StockLevel({
  stock,
  threshold,
}: {
  stock: number;
  threshold: number;
}) {
  if (stock <= 0) {
    return <StatusPill label="Agotado" tone="danger" />;
  }

  if (stock <= threshold) {
    return <StatusPill label="Stock bajo" tone="waiting" />;
  }

  return <QuietStatus label="Disponible" />;
}

function StockTable({ variants }: { variants: InventoryData["variants"] }) {
  return (
    <Table aria-labelledby="stock-title">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Variante</TableHead>
          <TableHead className="hidden sm:table-cell">Estado</TableHead>
          <TableHead className="text-right">Existencia</TableHead>
          <TableHead className="hidden text-right sm:table-cell">
            Umbral
          </TableHead>
          <TableHead>
            <span className="sr-only">Acciones</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {variants.map((item) => (
          <TableRow className="hover:bg-slate-50" key={item.id}>
            <TableCell className="w-full max-w-0 whitespace-normal">
              <span className="block font-semibold text-slate-900 sm:truncate">
                {item.productName}
              </span>
              <span className="block truncate text-sm text-slate-600">
                {item.variantName}
                <span className="hidden sm:inline"> · {item.sku}</span>
              </span>
              <span className="mt-1 block sm:hidden">
                <StockLevel
                  stock={item.stock}
                  threshold={item.lowStockThreshold}
                />
              </span>
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              <StockLevel
                stock={item.stock}
                threshold={item.lowStockThreshold}
              />
            </TableCell>
            <TableCell className="text-right text-base font-semibold text-slate-900 tabular-nums">
              {item.stock}
            </TableCell>
            <TableCell className="hidden text-right text-slate-600 tabular-nums sm:table-cell">
              {item.lowStockThreshold}
            </TableCell>
            <TableCell className="text-right">
              <NewMovementDialog
                trigger={
                  <Button
                    aria-label={`Ajustar ${item.productName} · ${item.variantName}`}
                    size="sm"
                    variant="outline"
                  >
                    Ajustar
                  </Button>
                }
                variantId={item.id}
                variants={variants}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function MovementsTable({
  movements,
}: {
  movements: InventoryData["movements"];
}) {
  return (
    <Table aria-labelledby="movements-title">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Variante</TableHead>
          <TableHead className="hidden sm:table-cell">Motivo</TableHead>
          <TableHead className="text-right">Cantidad</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {movements.map((item) => (
          <TableRow className="hover:bg-slate-50" key={item.id}>
            <TableCell className="w-full max-w-0">
              <span className="block truncate font-semibold text-slate-900">
                {item.productName}
              </span>
              <span className="block truncate text-sm text-slate-600">
                {item.variantName} · {formatDate(item.createdAt)}
                <span className="sm:hidden">
                  {" "}
                  · {movementReasonLabels[item.reason]}
                </span>
              </span>
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              <span className="text-slate-900">
                {movementReasonLabels[item.reason]}
              </span>
              {item.note ? (
                <span className="text-slate-600"> · {item.note}</span>
              ) : null}
            </TableCell>
            <TableCell
              className={cn(
                "text-right font-semibold tabular-nums",
                item.quantity > 0 ? "text-brand-ink" : "text-red-700"
              )}
            >
              {item.quantity > 0 ? "+" : "−"}
              {Math.abs(item.quantity)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const movementPreviewCount = 10;

const stockViews = [
  { label: "Todas", value: "all" },
  { label: "Por reponer", value: "low" },
  { label: "Agotadas", value: "out" },
] as const;

type StockView = (typeof stockViews)[number]["value"];

type StockItem = InventoryData["variants"][number];

function matchesStockView(item: StockItem, view: StockView) {
  if (view === "out") {
    return item.stock <= 0;
  }

  if (view === "low") {
    return item.stock <= item.lowStockThreshold;
  }

  return true;
}

function matchesStockQuery(item: StockItem, needle: string) {
  return (
    !needle ||
    [item.productName, item.variantName, item.sku]
      .join(" ")
      .toLowerCase()
      .includes(needle)
  );
}

function InventoryPage() {
  const [view, setView] = useState<StockView>("all");
  const [query, setQuery] = useState("");
  const [showAllMovements, setShowAllMovements] = useState(false);

  const inventory = useQuery({
    queryFn: () => listInventory(),
    queryKey: ["admin", "inventory"],
  });

  const variants = inventory.data?.variants ?? [];

  const lowCount = variants.filter((item) =>
    matchesStockView(item, "low")
  ).length;

  const needle = query.trim().toLowerCase();

  const visible = variants.filter(
    (item) => matchesStockView(item, view) && matchesStockQuery(item, needle)
  );

  return (
    <>
      <AdminPageHeader
        actions={<NewMovementDialog variants={variants} />}
        title="Inventario"
      />
      {inventory.isError ? (
        <AdminPanel>
          <AdminError
            message="No se pudo cargar el inventario."
            onRetry={() => inventory.refetch()}
          />
        </AdminPanel>
      ) : (
        <div className="flex flex-col gap-6">
          <AdminPanel
            description={
              inventory.isSuccess
                ? `${variants.length} variantes físicas, ${lowCount} por reponer.`
                : undefined
            }
            flush
            title="Existencias"
            titleId="stock-title"
          >
            <AdminListToolbar
              disabled={!inventory.isSuccess}
              filterLabel="Filtrar existencias"
              filters={stockViews.map((item) => ({
                count: inventory.isSuccess
                  ? variants.filter((entry) =>
                      matchesStockView(entry, item.value)
                    ).length
                  : undefined,
                label: item.label,
                value: item.value,
              }))}
              onFilterChange={setView}
              onQueryChange={setQuery}
              query={query}
              searchLabel="Buscar variantes"
              searchPlaceholder="Producto, variante o SKU"
              value={view}
            />
            {inventory.isPending && (
              <AdminLoading label="Cargando existencias" rows={5} />
            )}
            {inventory.isSuccess && variants.length === 0 && (
              <AdminEmpty
                description="Crea una variante física en un producto para llevar su inventario."
                icon={BoxesIcon}
                title="Sin productos físicos"
              />
            )}
            {inventory.isSuccess &&
              variants.length > 0 &&
              visible.length === 0 && (
                <AdminEmpty
                  description="Prueba con otro filtro o con otra búsqueda."
                  icon={SearchXIcon}
                  title="Ninguna variante coincide"
                />
              )}
            {visible.length > 0 && <StockTable variants={visible} />}
          </AdminPanel>
          <AdminPanel
            description="Las entradas y salidas más recientes."
            flush
            title="Movimientos recientes"
            titleId="movements-title"
          >
            {inventory.isPending && (
              <AdminLoading label="Cargando movimientos" rows={5} />
            )}
            {inventory.isSuccess && inventory.data.movements.length === 0 && (
              <AdminEmpty
                description="Usa Registrar movimiento para anotar la primera entrada."
                icon={HistoryIcon}
                title="Aún no hay movimientos"
              />
            )}
            {inventory.isSuccess && inventory.data.movements.length > 0 && (
              <>
                <MovementsTable
                  movements={
                    showAllMovements
                      ? inventory.data.movements
                      : inventory.data.movements.slice(0, movementPreviewCount)
                  }
                />
                {inventory.data.movements.length > movementPreviewCount ? (
                  <div className="border-t border-slate-100 px-5 py-3 sm:px-6">
                    <Button
                      aria-expanded={showAllMovements}
                      className="text-brand-ink px-0! hover:bg-transparent hover:underline"
                      onClick={() => setShowAllMovements((value) => !value)}
                      variant="ghost"
                    >
                      {showAllMovements
                        ? "Mostrar menos"
                        : `Ver los ${inventory.data.movements.length} movimientos`}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </AdminPanel>
        </div>
      )}
    </>
  );
}

export const Route = createFileRoute("/admin/inventory")({
  component: InventoryPage,
});
