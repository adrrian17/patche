import { Button, buttonVariants } from "@patche/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@patche/ui/components/card";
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
import { Textarea } from "@patche/ui/components/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@patche/ui/components/tooltip";
import { useForm } from "@tanstack/react-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ArrowLeftIcon,
  ClipboardListIcon,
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
import { MediaManager } from "@/components/admin/product-media";
import { StatusBadge } from "@/components/admin/status-badge";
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
      await router.navigate({ to: "/admin/products" });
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
    <Card className="rounded-xl shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <ClipboardListIcon
            aria-hidden="true"
            className="text-primary size-4"
          />
          Datos
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form
          id="product-basics"
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit();
          }}
        >
          <FieldGroup className="grid gap-5 md:grid-cols-2">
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
            <Field>
              <FieldLabel className="flex items-center gap-1.5">
                Slug
                <Tooltip>
                  <TooltipTrigger
                    aria-label="Sobre el slug"
                    className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 rounded-full outline-none focus-visible:ring-3"
                  >
                    <InfoIcon aria-hidden="true" className="size-3.5" />
                  </TooltipTrigger>
                  <TooltipContent>
                    Se genera automáticamente y se conserva al cambiar el
                    nombre.
                  </TooltipContent>
                </Tooltip>
              </FieldLabel>
              <p className="text-muted-foreground font-mono text-sm">
                /{product.slug}
              </p>
            </Field>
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
            <form.Field name="description">
              {(field) => (
                <Field className="md:col-span-2">
                  <FieldLabel htmlFor={field.name}>Descripción</FieldLabel>
                  <Textarea
                    id={field.name}
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                </Field>
              )}
            </form.Field>
          </FieldGroup>
        </form>
      </CardContent>
      <CardFooter className="justify-between">
        <Button onClick={archive} variant="destructive">
          <ArchiveIcon data-icon="inline-start" />
          Archivar
        </Button>
        <Button form="product-basics" type="submit">
          <SaveIcon data-icon="inline-start" />
          Guardar ficha
        </Button>
      </CardFooter>
    </Card>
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
        render={<Button size="sm" />}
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
      className={
        item.archivedAt
          ? "ring-foreground/15 dark:ring-foreground/20 rounded-xl opacity-60 shadow-none"
          : "ring-foreground/15 dark:ring-foreground/20 rounded-xl shadow-none"
      }
    >
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-3">
          <span>{item.name}</span>
          <StatusBadge status={item.archivedAt ? "archived" : "active"} />
        </CardTitle>
        <CardDescription>
          {variantKindLabels[item.kind]} · {formatMoney(item.priceAmount)} ·{" "}
          <span className="font-mono">{item.sku}</span>
        </CardDescription>
      </CardHeader>
      {item.kind === "digital" ? (
        <CardContent>
          {item.digitalFileName && item.digitalFileSize ? (
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <FileTextIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-red-500"
              />
              <span className="truncate">
                {item.digitalFileName} · {formatFileSize(item.digitalFileSize)}
              </span>
            </p>
          ) : (
            <p className="text-muted-foreground text-sm">
              Sin archivo digital.
            </p>
          )}
        </CardContent>
      ) : null}
      <CardFooter className="mt-auto justify-between">
        <Button
          onClick={toggleArchived}
          size="sm"
          variant={isArchived ? "outline" : "destructive"}
        >
          {isArchived ? (
            <ArchiveRestoreIcon data-icon="inline-start" />
          ) : (
            <ArchiveIcon data-icon="inline-start" />
          )}
          {isArchived ? "Desarchivar" : "Archivar"}
        </Button>
        <EditVariantDialog item={item} productId={productId} />
      </CardFooter>
    </Card>
  );
}

function VariantManager({ data }: { data: ProductData }) {
  return (
    <Card className="rounded-xl shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <LayersIcon aria-hidden="true" className="text-primary size-4" />
          Variantes
        </CardTitle>
        <CardDescription>
          El precio se puede cambiar cuando lo necesites.
        </CardDescription>
        <CardAction>
          <NewVariantDialog productId={data.product.id} />
        </CardAction>
      </CardHeader>
      <CardContent>
        {data.variants.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {data.variants.map((item) => (
              <VariantCard
                item={item}
                key={item.id}
                productId={data.product.id}
              />
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">
            Este producto todavía no tiene variantes.
          </p>
        )}
      </CardContent>
    </Card>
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
    return <p className="text-muted-foreground text-sm">Cargando producto…</p>;
  }

  if (product.isError || !product.data) {
    return (
      <p className="text-destructive text-sm">
        No se pudo encontrar o cargar el producto.
      </p>
    );
  }

  return (
    <>
      <AdminPageHeader
        actions={
          <Link
            className={buttonVariants({ variant: "outline" })}
            to="/admin/products"
          >
            <ArrowLeftIcon data-icon="inline-start" />
            Catálogo
          </Link>
        }
        eyebrow="Producto"
        title={
          <>
            {product.data.product.name}
            <StatusBadge
              className="px-3 py-1 text-sm"
              status={product.data.product.status}
            />
          </>
        }
      />
      <ProductBasics categories={categories.data ?? []} data={product.data} />
      <MediaManager
        media={product.data.media}
        productId={product.data.product.id}
      />
      <VariantManager data={product.data} />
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

const variantKindLabels = {
  digital: "Digital",
  physical: "Físico",
} satisfies Record<string, string>;

type VariantData = ProductData["variants"][number];
