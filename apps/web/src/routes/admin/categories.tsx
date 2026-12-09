import { Button } from "@patche/ui/components/button";
import { Input } from "@patche/ui/components/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@patche/ui/components/table";
import { useForm } from "@tanstack/react-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { SaveIcon, TagsIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { NewCategoryDialog } from "@/components/admin/new-category-dialog";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminPanel } from "@/components/admin/panel";
import {
  AdminEmpty,
  AdminError,
  AdminLoading,
} from "@/components/admin/query-state";
import {
  deleteCategory,
  listCategories,
  updateCategory,
} from "@/functions/categories";
import { errorMessage } from "@/lib/errors";

const categorySchema = z.object({
  name: z.string().trim().min(1, "Escribe un nombre"),
});

function CategoryRow({ item, queryClient }: CategoryRowProps) {
  const form = useForm({
    defaultValues: { name: item.name },
    onSubmit: async ({ value }) => {
      try {
        await updateCategory({ data: { id: item.id, ...value } });
        await queryClient.invalidateQueries({
          queryKey: ["admin", "categories"],
        });
        toast.success("Categoría actualizada");
      } catch (error) {
        toast.error(
          errorMessage(
            error instanceof Error ? error : null,
            "No se pudo actualizar"
          )
        );
      }
    },
    validators: { onSubmit: categorySchema },
  });

  async function remove() {
    try {
      await deleteCategory({ data: { id: item.id } });
      await queryClient.invalidateQueries({
        queryKey: ["admin", "categories"],
      });
      toast.success("Categoría eliminada");
    } catch (error) {
      toast.error(
        errorMessage(
          error instanceof Error ? error : null,
          "No se pudo eliminar"
        )
      );
    }
  }

  return (
    <TableRow className="hover:bg-slate-50">
      <TableCell className="w-full max-w-0">
        <form
          className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit();
          }}
        >
          <form.Field name="name">
            {(field) => (
              <Input
                aria-label={`Nombre de ${item.name}`}
                className="border-slate-200! bg-white px-3 font-semibold text-slate-900 hover:border-slate-400! focus-visible:border-[var(--color-field)]! sm:max-w-xs"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
              />
            )}
          </form.Field>
          <span className="truncate px-1 text-sm text-slate-600 sm:px-0">
            /{item.slug}
          </span>
        </form>
      </TableCell>
      <TableCell className="align-top sm:align-middle">
        <div className="flex items-center justify-end gap-3">
          <form.Subscribe
            selector={(state) => state.values.name.trim() !== item.name}
          >
            {(isDirty) => (
              <Button
                aria-label={`Guardar ${item.name}`}
                className={isDirty ? undefined : "invisible max-sm:hidden"}
                onClick={() => form.handleSubmit()}
                size="sm"
              >
                <SaveIcon data-icon="inline-start" />
                Guardar
              </Button>
            )}
          </form.Subscribe>
          <ConfirmDialog
            confirmLabel="Eliminar"
            description="Sus productos quedarán sin categoría. No se puede deshacer."
            onConfirm={remove}
            pendingLabel="Eliminando…"
            title={`¿Eliminar ${item.name}?`}
            trigger={
              <Button
                aria-label={`Eliminar ${item.name}`}
                className="text-slate-500 hover:bg-red-50 hover:text-red-700"
                size="icon"
                variant="ghost"
              />
            }
          >
            <Trash2Icon />
          </ConfirmDialog>
        </div>
      </TableCell>
    </TableRow>
  );
}

function CategoriesPage() {
  const queryClient = useQueryClient();

  const categories = useQuery({
    queryFn: () => listCategories(),
    queryKey: ["admin", "categories"],
  });

  return (
    <>
      <AdminPageHeader actions={<NewCategoryDialog />} title="Categorías" />
      <AdminPanel flush>
        {categories.isPending && (
          <AdminLoading label="Cargando categorías" rows={5} />
        )}
        {categories.isError && (
          <AdminError
            message="No se pudieron cargar las categorías."
            onRetry={() => categories.refetch()}
          />
        )}
        {categories.isSuccess && categories.data.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Nombre y slug</TableHead>
                <TableHead>
                  <span className="sr-only">Acciones</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.data.map((item) => (
                <CategoryRow
                  item={item}
                  key={item.id}
                  queryClient={queryClient}
                />
              ))}
            </TableBody>
          </Table>
        )}
        {categories.isSuccess && categories.data.length === 0 && (
          <AdminEmpty
            description="Usa Nueva categoría para crear la primera."
            icon={TagsIcon}
            headingLevel={2}
            title="Aún no hay categorías"
          />
        )}
      </AdminPanel>
    </>
  );
}

export const Route = createFileRoute("/admin/categories")({
  component: CategoriesPage,
});

interface CategoryRowProps {
  item: { id: string; name: string; slug: string };
  queryClient: ReturnType<typeof useQueryClient>;
}
