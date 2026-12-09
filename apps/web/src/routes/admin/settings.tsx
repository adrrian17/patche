import type { HomeImageSlot } from "@patche/storage";
import { Button } from "@patche/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@patche/ui/components/field";
import { Input } from "@patche/ui/components/input";
import { useForm } from "@tanstack/react-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ImageIcon, SaveIcon, UploadIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminPanel } from "@/components/admin/panel";
import { AdminError, AdminLoading } from "@/components/admin/query-state";
import { getHomeImages } from "@/functions/home-images";
import {
  getStoreSettings,
  updateShippingPolicy,
} from "@/functions/store-settings";
import { errorMessage } from "@/lib/errors";

function ShippingForm({
  freeShippingMinimumAmount,
  shippingRateAmount,
}: {
  freeShippingMinimumAmount: number;
  shippingRateAmount: number;
}) {
  const queryClient = useQueryClient();

  const form = useForm({
    defaultValues: {
      freeMinimumPesos: freeShippingMinimumAmount / 100,
      pesos: shippingRateAmount / 100,
    },
    onSubmit: async ({ value }) => {
      try {
        await updateShippingPolicy({
          data: {
            freeShippingMinimumAmount: Math.round(value.freeMinimumPesos * 100),
            shippingRateAmount: Math.round(value.pesos * 100),
          },
        });
        await queryClient.invalidateQueries({
          queryKey: ["admin", "settings"],
        });
        toast.success("Tarifa guardada");
      } catch (error) {
        toast.error(
          errorMessage(
            error instanceof Error ? error : null,
            "No se pudo guardar la tarifa"
          )
        );
      }
    },
  });

  return (
    <AdminPanel
      description="Se cobra una vez cuando el checkout trae al menos un producto físico, salvo que el subtotal alcance el mínimo de envío gratis."
      title="Tarifa de envío"
      titleId="shipping-title"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          form.handleSubmit();
        }}
      >
        <FieldGroup className="gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <form.Field name="pesos">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor="shipping-rate">Monto en MXN</FieldLabel>
                  <div className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-slate-500"
                    >
                      $
                    </span>
                    <Input
                      className="pl-7 tabular-nums"
                      id="shipping-rate"
                      min="0"
                      step="0.01"
                      type="number"
                      value={field.state.value}
                      onChange={(event) =>
                        field.handleChange(event.target.valueAsNumber)
                      }
                    />
                  </div>
                </Field>
              )}
            </form.Field>
            <form.Field name="freeMinimumPesos">
              {(field) => (
                <Field>
                  <FieldLabel htmlFor="free-shipping-minimum">
                    Envío gratis desde (MXN)
                  </FieldLabel>
                  <div className="relative">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-slate-500"
                    >
                      $
                    </span>
                    <Input
                      className="pl-7 tabular-nums"
                      aria-describedby="free-shipping-minimum-help"
                      id="free-shipping-minimum"
                      min="0"
                      step="0.01"
                      type="number"
                      value={field.state.value}
                      onChange={(event) =>
                        field.handleChange(event.target.valueAsNumber)
                      }
                    />
                  </div>
                  <FieldDescription id="free-shipping-minimum-help">
                    Deja 0 para cobrar siempre el envío.
                  </FieldDescription>
                </Field>
              )}
            </form.Field>
          </div>
          <div className="flex justify-end border-t border-slate-100 pt-5">
            <Button type="submit">
              <SaveIcon data-icon="inline-start" />
              Guardar tarifa
            </Button>
          </div>
        </FieldGroup>
      </form>
    </AdminPanel>
  );
}

async function uploadHomeImage(slot: HomeImageSlot, file: File) {
  const body = new FormData();
  body.set("slot", slot);
  body.set("file", file);

  try {
    const response = await fetch("/api/admin/home-images", {
      body,
      method: "POST",
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    return true;
  } catch (error) {
    toast.error(
      errorMessage(
        error instanceof Error ? error : null,
        "No se pudo subir la imagen"
      )
    );

    return false;
  }
}

function HomeImageField({
  label,
  slot,
  url,
}: {
  label: string;
  slot: HomeImageSlot;
  url: string | null;
}) {
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const inputId = `home-image-${slot}`;

  async function upload(file: File) {
    setUploading(true);

    const saved = await uploadHomeImage(slot, file).finally(() =>
      setUploading(false)
    );

    if (saved) {
      await queryClient.invalidateQueries({ queryKey: homeImagesQueryKey });
      toast.success("Imagen guardada");
    }
  }

  return (
    <Field className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-4 sm:flex sm:flex-col sm:items-stretch sm:gap-3">
      <div className="relative aspect-4/3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
        {url ? (
          <img alt="" className="size-full object-cover" src={url} />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-1.5 text-sm text-slate-600">
            <ImageIcon aria-hidden="true" className="size-5" />
            Sin imagen
          </div>
        )}
        {uploading ? (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 text-sm font-medium text-slate-900">
            Subiendo…
          </div>
        ) : null}
      </div>
      <div className="flex flex-col items-start gap-2">
        <FieldLabel className="text-slate-900" htmlFor={inputId}>
          {label}
        </FieldLabel>
        <input
          accept="image/avif,image/gif,image/jpeg,image/png,image/webp"
          className="peer sr-only"
          disabled={uploading}
          id={inputId}
          type="file"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";

            if (file) {
              await upload(file);
            }
          }}
        />
        <label
          className="peer-focus-visible:outline-brand inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:cursor-wait peer-disabled:opacity-60 hover:border-slate-900"
          htmlFor={inputId}
        >
          <UploadIcon aria-hidden="true" className="size-4" />
          {url ? "Cambiar" : "Subir"}
        </label>
      </div>
    </Field>
  );
}

function HomeImagesSection() {
  const homeImages = useQuery({
    queryFn: () => getHomeImages(),
    queryKey: homeImagesQueryKey,
  });

  return (
    <AdminPanel
      description="Las tres fotos grandes del inicio de la tienda. Al subir una imagen se reemplaza la anterior."
      title="Imágenes de inicio"
      titleId="home-images-title"
    >
      {homeImages.isPending && (
        <AdminLoading label="Cargando imágenes" rows={1} />
      )}
      {homeImages.isError && (
        <AdminError
          message="No se pudieron cargar las imágenes."
          onRetry={() => homeImages.refetch()}
        />
      )}
      {homeImages.isSuccess && (
        <div className="grid gap-4 sm:grid-cols-3 sm:gap-5">
          {homeImageFields.map(({ label, slot }) => (
            <HomeImageField
              key={slot}
              label={label}
              slot={slot}
              url={homeImages.data[slot]}
            />
          ))}
        </div>
      )}
    </AdminPanel>
  );
}

function SettingsPage() {
  const settings = useQuery({
    queryFn: () => getStoreSettings(),
    queryKey: ["admin", "settings"],
  });

  return (
    <>
      <AdminPageHeader title="Ajustes" />
      {settings.isPending && (
        <AdminPanel flush>
          <AdminLoading label="Cargando ajustes" rows={2} />
        </AdminPanel>
      )}
      {settings.isError && (
        <AdminPanel>
          <AdminError
            message="No se pudieron cargar los ajustes."
            onRetry={() => settings.refetch()}
          />
        </AdminPanel>
      )}
      {settings.isSuccess && settings.data && (
        <div className="flex flex-col gap-6">
          <ShippingForm
            freeShippingMinimumAmount={settings.data.freeShippingMinimumAmount}
            shippingRateAmount={settings.data.shippingRateAmount}
          />
          <HomeImagesSection />
        </div>
      )}
      {settings.isSuccess && !settings.data && (
        <AdminPanel>
          <p className="text-sm font-medium text-red-700" role="alert">
            No se encontraron los ajustes.
          </p>
        </AdminPanel>
      )}
    </>
  );
}

export const Route = createFileRoute("/admin/settings")({
  component: SettingsPage,
});

const homeImageFields: { label: string; slot: HomeImageSlot }[] = [
  { label: "Imagen principal", slot: "hero" },
  { label: "Collections", slot: "washi" },
  { label: "Escritura fina", slot: "pens" },
];

const homeImagesQueryKey = ["admin", "home-images"];
