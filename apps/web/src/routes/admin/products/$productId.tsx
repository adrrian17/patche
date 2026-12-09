import { Button, buttonVariants } from "@patche/ui/components/button";
import { Card } from "@patche/ui/components/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@patche/ui/components/dialog";
import {
  Field,
  FieldDescription,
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
import { Skeleton } from "@patche/ui/components/skeleton";
import { Textarea } from "@patche/ui/components/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@patche/ui/components/tooltip";
import { useForm } from "@tanstack/react-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { cn } from "cn";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ArrowUpRightIcon,
  FileTextIcon,
  InfoIcon,
  LayersIcon,
  PencilIcon,
  PlusIcon,
  SaveIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminPanel } from "@/components/admin/panel";
import { MediaManager } from "@/components/admin/product-media";
import { AdminError, AdminLoading } from "@/components/admin/query-state";
import { StatusBadge } from "@/components/admin/status-badge";
import { StatusPill } from "@/components/status-pill";
import { getAdminProduct } from "@/functions/admin-products";
import {
  archiveProduct,
  archiveVariant,
  unarchiveVariant,
  changeVariantPrice,
  createVariant,
  updateProduct,
  updateVariant,
} from "@/functions/catalog";
import { listCategories } from "@/functions/categories";
import { confirmDigitalUpload } from "@/functions/confirm-digital-upload";
import { createDigitalUploadUrl } from "@/functions/create-digital-upload-url";
import { errorMessage } from "@/lib/errors";
import { formatFileSize, formatMoney } from "@/lib/format";
import { productStatusLabels } from "@/lib/labels";

interface BasicsValues {
  categoryId: string;
  description: string;
  name: string;
  status: "active" | "draft";
}

function hasUnsavedChanges(values: BasicsValues, saved: BasicsValues) {
  return (
    values.name !== saved.name ||
    values.description !== saved.description ||
    values.categoryId !== saved.categoryId ||
    values.status !== saved.status
  );
}

function ProductBasics({
  categories,
  data,
}: {
  categories: { id: string; name: string }[];
  data: ProductData;
}) {
  const queryClient = useQueryClient();
  const { product } = data;

  const initialStatus: "active" | "draft" =
    product.status === "active" ? "active" : "draft";

  const form = useForm({
    defaultValues: {
      categoryId: product.categoryId ?? "none",
      description: product.description,
      name: product.name,
      status: initialStatus,
    },
    onSubmit: async ({ value }) => {
      try {
        await updateProduct({
          data: {
            ...value,
            categoryId: value.categoryId === "none" ? null : value.categoryId,
            id: product.id,
          },
        });
        await queryClient.invalidateQueries({
          queryKey: ["admin", "products"],
        });

        // Saved values become the new baseline for Descartar, unless the
        // admin kept typing while the save was in flight.
        if (!hasUnsavedChanges(form.state.values, value)) {
          form.reset({
            ...value,
            description: value.description.trim(),
            name: value.name.trim(),
          });
        }

        toast.success("Producto actualizado");
      } catch (error) {
        toast.error(
          errorMessage(
            error instanceof Error ? error : null,
            "No se pudo actualizar el producto"
          )
        );
      }
    },
  });

  const router = useRouter();

  async function archive() {
    try {
      await archiveProduct({ data: { id: product.id } });
      await queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
      toast.success("Producto archivado");
      await router.navigate({ to: backToProducts.to });
    } catch (error) {
      toast.error(
        errorMessage(
          error instanceof Error ? error : null,
          "No se pudo archivar"
        )
      );
    }
  }

  return (
    <>
      <AdminPanel
        className="lg:col-start-1"
        title="Datos"
        titleId="product-basics-title"
      >
        <form
          id="product-basics"
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit();
          }}
        >
          <FieldGroup className="gap-5">
            <form.Field name="name">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor={field.name}>Nombre</FieldLabel>
                  <Input
                    id={field.name}
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                </Field>
              )}
            </form.Field>
            <form.Field name="description">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor={field.name}>Descripción</FieldLabel>
                  <Textarea
                    className="min-h-28"
                    id={field.name}
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                </Field>
              )}
            </form.Field>
          </FieldGroup>
        </form>
      </AdminPanel>
      <aside className="flex flex-col gap-6 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-start">
        <AdminPanel title="Publicación" titleId="product-publish-title">
          <FieldGroup className="gap-5">
            <form.Field name="categoryId">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor="product-category">Categoría</FieldLabel>
                  <Select
                    value={field.state.value}
                    onValueChange={(value) =>
                      field.handleChange(value ?? "none")
                    }
                  >
                    <SelectTrigger className="w-full" id="product-category">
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
                  <FieldLabel htmlFor="product-status">Estado</FieldLabel>
                  <Select
                    value={field.state.value}
                    onValueChange={(value) =>
                      field.handleChange(
                        value === "active" ? "active" : "draft"
                      )
                    }
                  >
                    <SelectTrigger className="w-full" id="product-status">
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
            <Field>
              <FieldLabel className="flex items-center gap-1.5">
                Slug
                <Tooltip>
                  <TooltipTrigger
                    aria-label="Sobre el slug"
                    className="focus-visible:outline-brand rounded-full text-slate-500 hover:text-slate-900 focus-visible:outline-2"
                  >
                    <InfoIcon aria-hidden="true" className="size-3.5" />
                  </TooltipTrigger>
                  <TooltipContent>
                    Se genera automáticamente y se conserva al cambiar el
                    nombre.
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <p className="text-sm break-all text-slate-600">
                /{product.slug}
              </p>
            </Field>
          </FieldGroup>
          <div className="mt-6 border-t border-slate-100 pt-4">
            <Button
              className="w-full text-slate-600 hover:bg-red-50 hover:text-red-700"
              onClick={archive}
              variant="ghost"
            >
              <ArchiveIcon data-icon="inline-start" />
              Archivar
            </Button>
          </div>
        </AdminPanel>
      </aside>
      <form.Subscribe
        selector={(state) =>
          hasUnsavedChanges(state.values, {
            categoryId: product.categoryId ?? "none",
            description: product.description,
            name: product.name,
            status: initialStatus,
          })
        }
      >
        {(hasChanges) =>
          hasChanges ? (
            <div
              aria-live="polite"
              className="border-brand sticky bottom-4 z-10 order-last flex items-center justify-between gap-3 rounded-2xl border bg-white p-2.5 shadow-lg sm:pl-5 lg:col-span-2 lg:col-start-1"
            >
              <p className="text-sm font-semibold text-slate-900 max-sm:sr-only">
                Cambios sin guardar
              </p>
              <div className="flex flex-1 justify-end gap-2 *:max-sm:flex-1">
                <Button onClick={() => form.reset()} variant="outline">
                  Descartar
                </Button>
                <Button form="product-basics" type="submit">
                  <SaveIcon data-icon="inline-start" />
                  Guardar ficha
                </Button>
              </div>
            </div>
          ) : null
        }
      </form.Subscribe>
    </>
  );
}

// Lives inside DialogContent, so it mounts fresh every time the dialog opens.
function NewVariantForm({
  onDone,
  productId,
}: {
  onDone: () => void;
  productId: string;
}) {
  const queryClient = useQueryClient();

  const form = useForm({
    defaultValues: newVariantDefaults,
    onSubmit: async ({ value }) => {
      try {
        await createVariant({ data: { ...value, productId } });
        await queryClient.invalidateQueries({
          queryKey: ["admin", "products", productId],
        });
        toast.success("Variante creada");
        onDone();
      } catch (error) {
        toast.error(
          errorMessage(
            error instanceof Error ? error : null,
            "No se pudo crear la variante"
          )
        );
      }
    },
  });

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        form.handleSubmit();
      }}
    >
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <form.Field name="name">
          {(field) => (
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="variant-name">Nombre</FieldLabel>
              <Input
                id="variant-name"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
              />
            </Field>
          )}
        </form.Field>
        <form.Field name="sku">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="variant-sku">SKU</FieldLabel>
              <Input
                id="variant-sku"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
              />
            </Field>
          )}
        </form.Field>
        <form.Field name="kind">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="variant-kind">Tipo</FieldLabel>
              <Select
                value={field.state.value}
                onValueChange={(value) =>
                  field.handleChange(
                    value === "digital" ? "digital" : "physical"
                  )
                }
              >
                <SelectTrigger className="w-full" id="variant-kind">
                  <SelectValue>
                    {(value: keyof typeof variantKindLabels) =>
                      variantKindLabels[value]
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="physical">Físico</SelectItem>
                    <SelectItem value="digital">Digital</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          )}
        </form.Field>
        <form.Field name="priceAmount">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="variant-price">
                Precio en centavos
              </FieldLabel>
              <Input
                id="variant-price"
                min="0"
                type="number"
                value={field.state.value}
                onChange={(event) =>
                  field.handleChange(event.target.valueAsNumber)
                }
              />
            </Field>
          )}
        </form.Field>
      </FieldGroup>
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>
          Cancelar
        </DialogClose>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button disabled={isSubmitting} type="submit">
              <PlusIcon data-icon="inline-start" />
              {isSubmitting ? "Creando…" : "Crear variante"}
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  );
}

function NewVariantDialog({ productId }: { productId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger render={<Button />}>
        <PlusIcon data-icon="inline-start" />
        Nueva variante
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nueva variante</DialogTitle>
        </DialogHeader>
        <NewVariantForm onDone={() => setOpen(false)} productId={productId} />
      </DialogContent>
    </Dialog>
  );
}

function requireDigitalUpload(response: Response): void {
  if (!response.ok) {
    throw new Error("R2 rechazó el archivo");
  }
}

// Lives inside DialogContent, so it starts from the saved values every time it opens.
function EditVariantForm({
  item,
  onDone,
  productId,
}: {
  item: VariantData;
  onDone: () => void;
  productId: string;
}) {
  const queryClient = useQueryClient();

  const form = useForm({
    defaultValues: {
      lowStockThreshold: item.lowStockThreshold,
      name: item.name,
      priceAmount: item.priceAmount,
      sku: item.sku,
    },
    onSubmit: async ({ value }) => {
      if (
        !Number.isInteger(value.priceAmount) ||
        value.priceAmount < 0 ||
        value.priceAmount > 100_000_000
      ) {
        toast.error("Escribe un precio válido en centavos");

        return;
      }

      try {
        await updateVariant({
          data: {
            id: item.id,
            lowStockThreshold: value.lowStockThreshold,
            name: value.name,
            sku: value.sku,
          },
        });

        if (value.priceAmount !== item.priceAmount) {
          await changeVariantPrice({
            data: { id: item.id, priceAmount: value.priceAmount },
          });
        }

        await queryClient.invalidateQueries({
          queryKey: ["admin", "products", productId],
        });
        toast.success("Variante actualizada");
        onDone();
      } catch (error) {
        toast.error(
          errorMessage(
            error instanceof Error ? error : null,
            "No se pudo actualizar la variante"
          )
        );
      }
    },
  });

  async function uploadDigital(file: File) {
    try {
      const upload = await createDigitalUploadUrl({
        data: {
          contentType: file.type || "application/octet-stream",
          fileName: file.name,
          size: file.size,
          variantId: item.id,
        },
      });

      const response = await fetch(upload.url, {
        body: file,
        headers: { "Content-Type": upload.contentType },
        method: "PUT",
      });

      requireDigitalUpload(response);
      await confirmDigitalUpload({
        data: {
          intentId: upload.intentId,
        },
      });
      await queryClient.invalidateQueries({
        queryKey: ["admin", "products", productId],
      });
      toast.success("Archivo digital guardado");
    } catch (error) {
      toast.error(
        errorMessage(
          error instanceof Error ? error : null,
          "No se pudo subir el archivo"
        )
      );
    }
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        form.handleSubmit();
      }}
    >
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <form.Field name="name">
          {(field) => (
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor={`${item.id}-name`}>Nombre</FieldLabel>
              <Input
                id={`${item.id}-name`}
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
              />
            </Field>
          )}
        </form.Field>
        <form.Field name="sku">
          {(field) => (
            <Field>
              <FieldLabel htmlFor={`${item.id}-sku`}>SKU</FieldLabel>
              <Input
                id={`${item.id}-sku`}
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
              />
            </Field>
          )}
        </form.Field>
        <form.Field name="priceAmount">
          {(field) => (
            <Field>
              <FieldLabel htmlFor={`${item.id}-price`}>
                Precio en centavos
              </FieldLabel>
              <Input
                id={`${item.id}-price`}
                min="0"
                type="number"
                value={field.state.value}
                onChange={(event) =>
                  field.handleChange(event.target.valueAsNumber)
                }
              />
            </Field>
          )}
        </form.Field>
        {item.kind === "physical" && (
          <form.Field name="lowStockThreshold">
            {(field) => (
              <Field>
                <FieldLabel htmlFor={`${item.id}-stock`}>
                  Umbral de stock
                </FieldLabel>
                <Input
                  id={`${item.id}-stock`}
                  min="0"
                  type="number"
                  value={field.state.value}
                  onChange={(event) =>
                    field.handleChange(event.target.valueAsNumber)
                  }
                />
              </Field>
            )}
          </form.Field>
        )}
        {item.kind === "digital" && (
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor={`${item.id}-file`}>Archivo digital</FieldLabel>
            <Input
              id={`${item.id}-file`}
              onChange={async (event) => {
                const file = event.target.files?.[0];

                if (file) {
                  await uploadDigital(file);
                }
              }}
              type="file"
            />
            {item.digitalFileName && item.digitalFileSize ? (
              <FieldDescription className="flex items-center gap-2 rounded-lg border px-3 py-2">
                <FileTextIcon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-red-500"
                />
                <span className="truncate">
                  {item.digitalFileName} ·{" "}
                  {formatFileSize(item.digitalFileSize)}
                </span>
              </FieldDescription>
            ) : (
              <FieldDescription>Máximo 500 MB.</FieldDescription>
            )}
          </Field>
        )}
      </FieldGroup>
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>
          Cancelar
        </DialogClose>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button disabled={isSubmitting} type="submit">
              <SaveIcon data-icon="inline-start" />
              {isSubmitting ? "Guardando…" : "Guardar"}
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  );
}

function EditVariantDialog({
  item,
  productId,
}: {
  item: VariantData;
  productId: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger
        disabled={Boolean(item.archivedAt)}
        render={<Button size="sm" variant="outline" />}
      >
        <PencilIcon data-icon="inline-start" />
        Editar
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar {item.name}</DialogTitle>
        </DialogHeader>
        <EditVariantForm
          item={item}
          onDone={() => setOpen(false)}
          productId={productId}
        />
      </DialogContent>
    </Dialog>
  );
}

function DigitalFileStatus({ item }: { item: VariantData }) {
  if (!item.digitalFileName || !item.digitalFileSize) {
    return (
      <StatusPill
        className="mt-0.5 w-fit"
        label="Falta subir el archivo digital"
        tone="waiting"
      />
    );
  }

  return (
    <p className="flex items-center gap-1.5 text-sm text-slate-600">
      <FileTextIcon
        aria-hidden="true"
        className="text-brand-ink size-4 shrink-0"
      />
      <span className="truncate">
        {item.digitalFileName} · {formatFileSize(item.digitalFileSize)}
      </span>
    </p>
  );
}

function VariantCard({
  item,
  productId,
}: {
  item: VariantData;
  productId: string;
}) {
  const queryClient = useQueryClient();
  const isArchived = Boolean(item.archivedAt);

  async function toggleArchived() {
    try {
      await (isArchived ? unarchiveVariant : archiveVariant)({
        data: { id: item.id },
      });
      await queryClient.invalidateQueries({
        queryKey: ["admin", "products", productId],
      });
      toast.success(
        isArchived ? "Variante desarchivada" : "Variante archivada"
      );
    } catch (error) {
      toast.error(
        errorMessage(
          error instanceof Error ? error : null,
          isArchived ? "No se pudo desarchivar" : "No se pudo archivar"
        )
      );
    }
  }

  return (
    <Card
      className={cn(
        "gap-3 rounded-2xl py-4 shadow-none ring-1 ring-slate-200 [--card-spacing:--spacing(4)] sm:flex-row sm:items-center sm:gap-4 sm:px-1",
        isArchived && "bg-slate-50"
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1 px-4 sm:pr-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3
            className={cn(
              "font-body text-base font-semibold",
              isArchived ? "text-slate-600" : "text-slate-900"
            )}
          >
            {item.name}
          </h3>
          {isArchived ? <StatusBadge status="archived" /> : null}
        </div>
        <p className="text-sm text-slate-600">
          {variantKindLabels[item.kind]} · {formatMoney(item.priceAmount)} ·{" "}
          {item.sku}
        </p>
        {item.kind === "digital" ? <DigitalFileStatus item={item} /> : null}
      </div>
      <div className="flex shrink-0 gap-2 px-4 sm:pl-0">
        <EditVariantDialog item={item} productId={productId} />
        <Button
          className={
            isArchived
              ? undefined
              : "text-slate-600 hover:bg-red-50 hover:text-red-700"
          }
          onClick={toggleArchived}
          size="sm"
          variant={isArchived ? "outline" : "ghost"}
        >
          {isArchived ? (
            <ArchiveRestoreIcon data-icon="inline-start" />
          ) : (
            <ArchiveIcon data-icon="inline-start" />
          )}
          {isArchived ? "Desarchivar" : "Archivar"}
        </Button>
      </div>
    </Card>
  );
}

function VariantManager({ data }: { data: ProductData }) {
  const active = data.variants.filter((item) => !item.archivedAt).length;

  return (
    <AdminPanel
      action={<NewVariantDialog productId={data.product.id} />}
      className="lg:col-start-1"
      description={
        data.variants.length
          ? `${active} ${active === 1 ? "variante activa" : "variantes activas"}. El precio se puede cambiar cuando lo necesites.`
          : "Cada versión que se vende: tamaño, color o formato digital."
      }
      title="Variantes"
      titleId="product-variants-title"
    >
      {data.variants.length ? (
        <div className="flex flex-col gap-3">
          {data.variants.map((item) => (
            <VariantCard
              item={item}
              key={item.id}
              productId={data.product.id}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center">
          <LayersIcon aria-hidden="true" className="size-5 text-slate-500" />
          <p className="text-sm text-slate-600">
            Este producto todavía no tiene variantes.
          </p>
        </div>
      )}
    </AdminPanel>
  );
}

function ProductDetailPage() {
  const { productId } = Route.useParams();

  const product = useQuery({
    queryFn: () => getAdminProduct({ data: { id: productId } }),
    queryKey: ["admin", "products", productId],
  });

  const categories = useQuery({
    queryFn: () => listCategories(),
    queryKey: ["admin", "categories"],
  });

  if (product.isPending) {
    return (
      <>
        <AdminPageHeader
          back={backToProducts}
          title={
            <>
              <span className="sr-only">Cargando producto</span>
              <span
                aria-hidden="true"
                className="block h-9 w-72 max-w-full animate-pulse rounded-full bg-slate-200/80 motion-reduce:animate-none"
              />
            </>
          }
        />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <AdminPanel flush>
            <AdminLoading label="Cargando producto" rows={4} />
          </AdminPanel>
          <AdminPanel className="hidden lg:block">
            <div aria-hidden="true" className="flex flex-col gap-4">
              <Skeleton className="h-5 w-28 rounded-full bg-slate-200/80" />
              <Skeleton className="h-10 rounded-xl bg-slate-200/80" />
              <Skeleton className="h-10 rounded-xl bg-slate-200/80" />
              <Skeleton className="h-10 rounded-full bg-slate-200/80" />
            </div>
          </AdminPanel>
        </div>
      </>
    );
  }

  if (product.isError || !product.data) {
    return (
      <>
        <AdminPageHeader back={backToProducts} title="Producto no disponible" />
        <AdminPanel>
          <AdminError
            message="No se pudo encontrar o cargar el producto."
            onRetry={() => product.refetch()}
          />
        </AdminPanel>
      </>
    );
  }

  const current = product.data.product;

  return (
    <>
      <AdminPageHeader
        actions={
          current.status === "active" ? (
            <a
              className={buttonVariants({ variant: "outline" })}
              data-size="default"
              data-variant="outline"
              href={`/products/${current.slug}`}
              rel="noopener"
              target="_blank"
            >
              Ver en la tienda
              <ArrowUpRightIcon data-icon="inline-end" />
              <span className="sr-only">(se abre en otra pestaña)</span>
            </a>
          ) : null
        }
        back={backToProducts}
        meta={<StatusBadge status={current.status} />}
        title={current.name}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <ProductBasics categories={categories.data ?? []} data={product.data} />
        <VariantManager data={product.data} />
        <div className="lg:col-start-1">
          <MediaManager media={product.data.media} productId={current.id} />
        </div>
      </div>
    </>
  );
}

export const Route = createFileRoute("/admin/products/$productId")({
  component: ProductDetailPage,
});

type ProductData = Awaited<ReturnType<typeof getAdminProduct>>;

interface NewVariantValues {
  kind: "digital" | "physical";
  lowStockThreshold: number;
  name: string;
  priceAmount: number;
  sku: string;
}

const newVariantDefaults: NewVariantValues = {
  kind: "physical",
  lowStockThreshold: 5,
  name: "",
  priceAmount: 0,
  sku: "",
};

const backToProducts = { label: "Productos", to: "/admin/products" } as const;

const variantKindLabels = {
  digital: "Digital",
  physical: "Físico",
} satisfies Record<string, string>;

type VariantData = ProductData["variants"][number];
