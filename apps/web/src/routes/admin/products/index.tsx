import { Button, buttonVariants } from "@patche/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
  DialogFooter,
} from "@patche/ui/components/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@patche/ui/components/field";
import { Input } from "@patche/ui/components/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@patche/ui/components/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@patche/ui/components/table";
import { Textarea } from "@patche/ui/components/textarea";
import { useForm } from "@tanstack/react-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import {
  ChevronDownIcon,
  ImageIcon,
  NotebookTabsIcon,
  PencilIcon,
  PlusIcon,
  SearchXIcon,
} from "lucide-react";
import { Fragment, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { AdminListToolbar } from "@/components/admin/list-toolbar";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminPanel } from "@/components/admin/panel";
import { MediaViewer } from "@/components/admin/product-media";
import {
  AdminEmpty,
  AdminError,
  AdminLoading,
} from "@/components/admin/query-state";
import { QuietStatus, StatusBadge } from "@/components/admin/status-badge";
import { StatusPill } from "@/components/status-pill";
import { listAdminProducts } from "@/functions/admin-products";
import { createProduct } from "@/functions/catalog";
import { listCategories } from "@/functions/categories";
import { errorMessage } from "@/lib/errors";
import { formatMoney, formatShortDay } from "@/lib/format";
import { productStatusLabels } from "@/lib/labels";

const productSchema = z.object({
  categoryId: z.string(),
  description: z.string().max(10_000),
  name: z.string().trim().min(1, "Escribe un nombre").max(160),
  status: z.enum(["draft", "active"]),
});

interface NewProductValues {
  categoryId: string;
  description: string;
  name: string;
  status: "active" | "draft";
}

const newProductDefaults: NewProductValues = {
  categoryId: "none",
  description: "",
  name: "",
  status: "draft",
};

function variantSummary(variants: ProductListItem["variants"]) {
  const active = variants.filter(({ archivedAt }) => !archivedAt);

  const count =
    active.length === 1 ? "1 variante" : `${active.length} variantes`;

  if (!active.length) {
    return count;
  }

  const prices = active.map(({ priceAmount }) => priceAmount);
  const min = Math.min(...prices);
  const max = Math.max(...prices);

  const range =
    min === max
      ? formatMoney(min)
      : `${formatMoney(min)} – ${formatMoney(max)}`;

  return `${count} · ${range}`;
}

function ProductThumbnail({ item }: { item: ProductListItem }) {
  const [viewingIndex, setViewingIndex] = useState<number | null>(null);

  if (!item.mainImage) {
    return (
      <div className="flex size-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
        <ImageIcon aria-hidden="true" className="size-4" />
        <span className="sr-only">Sin imagen</span>
      </div>
    );
  }

  const image = {
    alt: item.mainImage.alt || item.name,
    url: item.mainImage.url,
  };

  return (
    <>
      <button
        aria-label={`Ver en grande: ${image.alt}`}
        className="focus-visible:outline-brand block cursor-zoom-in rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2"
        onClick={() => setViewingIndex(0)}
        type="button"
      >
        <img
          alt={item.mainImage.alt}
          className="size-12 rounded-xl bg-slate-100 object-cover"
          src={item.mainImage.url}
        />
      </button>
      <MediaViewer
        index={viewingIndex}
        media={[image]}
        onIndexChange={setViewingIndex}
      />
    </>
  );
}

function ProductsTable({ products }: { products: ProductListItem[] }) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  function toggle(id: string) {
    setExpandedIds((current) => {
      const next = new Set(current);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  }

  return (
    <Table>
      <TableHeader>
        <TableRow className="hidden hover:bg-transparent sm:table-row">
          <TableHead className="w-20">
            <span className="sr-only">Imagen</span>
          </TableHead>
          <TableHead>Producto</TableHead>
          <TableHead className="hidden md:table-cell">Variantes</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead className="hidden lg:table-cell">Creado</TableHead>
          <TableHead className="hidden sm:table-cell">
            <span className="sr-only">Editar</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {products.map((item) => {
          const isExpanded = expandedIds.has(item.id);
          const variantsId = `variants-${item.id}`;

          return (
            <Fragment key={item.id}>
              <TableRow className="hover:bg-slate-50">
                <TableCell className="py-2!">
                  <ProductThumbnail item={item} />
                </TableCell>
                <TableCell className="max-w-0 min-w-40 whitespace-normal md:max-w-none">
                  <Link
                    className="hover:text-brand-ink focus-visible:outline-brand rounded-sm font-semibold text-slate-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                    params={{ productId: item.id }}
                    to="/admin/products/$productId"
                  >
                    {item.name}
                  </Link>
                  <span className="block truncate text-sm text-slate-600">
                    /{item.slug}
                  </span>
                  <span className="block text-sm text-slate-900 tabular-nums md:hidden">
                    {variantSummary(item.variants)}
                  </span>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {item.variants.length ? (
                    <Button
                      aria-controls={variantsId}
                      aria-expanded={isExpanded}
                      onClick={() => toggle(item.id)}
                      className="hover:text-brand-ink h-auto! px-0! py-0 font-medium text-slate-700 hover:bg-transparent has-data-[icon=inline-end]:pr-0 aria-expanded:bg-transparent aria-expanded:text-slate-900 dark:hover:bg-transparent"
                      size="sm"
                      variant="ghost"
                    >
                      {variantSummary(item.variants)}
                      <ChevronDownIcon
                        className={cn(
                          "transition-transform",
                          isExpanded && "rotate-180"
                        )}
                        data-icon="inline-end"
                      />
                    </Button>
                  ) : (
                    <span className="text-sm text-slate-600">
                      Sin variantes
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  {item.status === "active" ? (
                    <QuietStatus label="Activo" />
                  ) : (
                    <StatusBadge status={item.status} />
                  )}
                </TableCell>
                <TableCell className="hidden text-slate-600 lg:table-cell">
                  {formatShortDay(item.createdAt)}
                </TableCell>
                <TableCell className="hidden text-right sm:table-cell">
                  <Link
                    className={buttonVariants({
                      size: "icon-sm",
                      variant: "ghost",
                    })}
                    params={{ productId: item.id }}
                    to="/admin/products/$productId"
                  >
                    <PencilIcon />
                    <span className="sr-only">Editar {item.name}</span>
                  </Link>
                </TableCell>
              </TableRow>
              {isExpanded ? (
                <TableRow className="bg-slate-50/70 hover:bg-slate-50/70">
                  <TableCell className="hidden md:table-cell" colSpan={2} />
                  <TableCell className="whitespace-normal" colSpan={4}>
                    <ul
                      aria-label={`Variantes de ${item.name}`}
                      className="flex flex-col divide-y"
                      id={variantsId}
                    >
                      {item.variants.map((entry) => (
                        <li
                          className={cn(
                            "flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm",
                            entry.archivedAt && "text-slate-500"
                          )}
                          key={entry.id}
                        >
                          <span className="font-semibold text-slate-900">
                            {entry.name}
                          </span>
                          <span className="text-slate-600 tabular-nums">
                            {formatMoney(entry.priceAmount)}
                          </span>
                          {entry.kind === "physical" ? (
                            <StatusPill
                              label={`Stock ${entry.stock}`}
                              tone={
                                entry.stock <= entry.lowStockThreshold
                                  ? "waiting"
                                  : "neutral"
                              }
                            />
                          ) : null}
                          {entry.archivedAt ? (
                            <StatusBadge status="archived" />
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </TableCell>
                </TableRow>
              ) : null}
            </Fragment>
          );
        })}
      </TableBody>
    </Table>
  );
}

function NewProductDialog({
  categories,
}: {
  categories: { id: string; name: string }[];
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const form = useForm({
    defaultValues: newProductDefaults,
    onSubmit: async ({ value }) => {
      try {
        const created = await createProduct({
          data: {
            ...value,
            categoryId: value.categoryId === "none" ? null : value.categoryId,
          },
        });

        await queryClient.invalidateQueries({
          queryKey: ["admin", "products"],
        });
        toast.success("Producto creado");
        setOpen(false);
        form.reset();
        await navigate({
          params: { productId: created.id },
          to: "/admin/products/$productId",
        });
      } catch (error) {
        toast.error(
          errorMessage(
            error instanceof Error ? error : null,
            "No se pudo crear el producto"
          )
        );
      }
    },
    validators: { onSubmit: productSchema },
  });

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger render={<Button />}>
        <PlusIcon data-icon="inline-start" />
        Nuevo producto
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuevo producto</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            event.stopPropagation();
            form.handleSubmit();
          }}
        >
          <FieldGroup>
            <form.Field name="name">
              {(field) => (
                <Field data-invalid={field.state.meta.errors.length > 0}>
                  <FieldLabel htmlFor={field.name}>Nombre</FieldLabel>
                  <Input
                    aria-invalid={field.state.meta.errors.length > 0}
                    id={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                  {field.state.meta.errors.map((error) => (
                    <FieldError key={error?.message}>
                      {error?.message}
                    </FieldError>
                  ))}
                </Field>
              )}
            </form.Field>
            <form.Field name="description">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor={field.name}>Descripción</FieldLabel>
                  <Textarea
                    id={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                </Field>
              )}
            </form.Field>
            <form.Field name="categoryId">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor="new-product-category">
                    Categoría
                  </FieldLabel>
                  <Select
                    value={field.state.value}
                    onValueChange={(value) =>
                      field.handleChange(value ?? "none")
                    }
                  >
                    <SelectTrigger className="w-full" id="new-product-category">
                      <SelectValue>
                        {(value: string) =>
                          categories.find((item) => item.id === value)?.name ??
                          "Sin categoría"
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="none">Sin categoría</SelectItem>
                        {categories.map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {item.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              )}
            </form.Field>
            <form.Field name="status">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor="new-product-status">
                    Estado inicial
                  </FieldLabel>
                  <Select
                    value={field.state.value}
                    onValueChange={(value) =>
                      field.handleChange(
                        value === "active" ? "active" : "draft"
                      )
                    }
                  >
                    <SelectTrigger className="w-full" id="new-product-status">
                      <SelectValue>
                        {(value: keyof typeof productStatusLabels) =>
                          productStatusLabels[value]
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="draft">Borrador</SelectItem>
                        <SelectItem value="active">Activo</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
              )}
            </form.Field>
          </FieldGroup>
          <DialogFooter className="mt-6">
            <DialogClose render={<Button variant="outline" />}>
              Cancelar
            </DialogClose>
            <form.Subscribe
              selector={(state) => ({
                canSubmit: state.canSubmit,
                isSubmitting: state.isSubmitting,
              })}
            >
              {({ canSubmit, isSubmitting }) => (
                <Button disabled={!canSubmit || isSubmitting} type="submit">
                  <PlusIcon data-icon="inline-start" />
                  {isSubmitting ? "Creando…" : "Crear producto"}
                </Button>
              )}
            </form.Subscribe>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const productViews = [
  { label: "Todos", value: "all" },
  { label: "Activos", value: "active" },
  { label: "Borradores", value: "draft" },
  { label: "Archivados", value: "archived" },
] as const;

type ProductView = (typeof productViews)[number]["value"];

function matchesView(item: ProductListItem, view: ProductView) {
  return view === "all" || item.status === view;
}

function ProductsPage() {
  const [view, setView] = useState<ProductView>("all");
  const [query, setQuery] = useState("");

  const products = useQuery({
    queryFn: () => listAdminProducts(),
    queryKey: ["admin", "products"],
  });

  const categories = useQuery({
    queryFn: () => listCategories(),
    queryKey: ["admin", "categories"],
  });

  const all = products.data ?? [];
  const needle = query.trim().toLowerCase();

  const visible = all.filter(
    (item) =>
      matchesView(item, view) &&
      (!needle ||
        item.name.toLowerCase().includes(needle) ||
        item.slug.includes(needle))
  );

  return (
    <>
      <AdminPageHeader
        actions={<NewProductDialog categories={categories.data ?? []} />}
        title="Productos"
      />
      <AdminPanel flush>
        {products.isError ? null : (
          <AdminListToolbar
            disabled={!products.isSuccess}
            filterLabel="Filtrar productos"
            filters={productViews.map((item) => ({
              count: products.isSuccess
                ? all.filter((product) => matchesView(product, item.value))
                    .length
                : undefined,
              label: item.label,
              value: item.value,
            }))}
            onFilterChange={setView}
            onQueryChange={setQuery}
            query={query}
            searchLabel="Buscar productos"
            searchPlaceholder="Nombre o slug"
            value={view}
          />
        )}
        {products.isPending && (
          <AdminLoading label="Cargando productos" rows={6} />
        )}
        {products.isError && (
          <AdminError
            message="No se pudieron cargar los productos."
            onRetry={() => products.refetch()}
          />
        )}
        {products.isSuccess && all.length === 0 && (
          <AdminEmpty
            description="Usa Nuevo producto para crear el primero."
            icon={NotebookTabsIcon}
            headingLevel={2}
            title="Aún no hay productos"
          />
        )}
        {products.isSuccess && all.length > 0 && visible.length === 0 && (
          <AdminEmpty
            description="Prueba con otro filtro o con otra búsqueda."
            icon={SearchXIcon}
            headingLevel={2}
            title="Ningún producto coincide"
          />
        )}
        {visible.length > 0 && <ProductsTable products={visible} />}
      </AdminPanel>
    </>
  );
}

export const Route = createFileRoute("/admin/products/")({
  component: ProductsPage,
});

type ProductListItem = Awaited<ReturnType<typeof listAdminProducts>>[number];
