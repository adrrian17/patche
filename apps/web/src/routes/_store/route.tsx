import { Outlet, createFileRoute } from "@tanstack/react-router";

import { SiteFooter } from "@/components/storefront/site-footer";
import { SiteHeader } from "@/components/storefront/site-header";
import { getUser } from "@/functions/get-user";
import { loadStoreChrome } from "@/lib/store-chrome";

function StoreLayout() {
  const { user } = Route.useRouteContext();
  const { categories, shippingOffer } = Route.useLoaderData();

  return (
    <div className="storefront bg-paper font-body flex min-h-svh flex-col text-slate-800">
      <SiteHeader
        categories={categories}
        shippingOffer={shippingOffer}
        user={user}
      />
      <main className="flex-1">
        <Outlet />
      </main>
      <SiteFooter shippingOffer={shippingOffer} />
    </div>
  );
}

export const Route = createFileRoute("/_store")({
  beforeLoad: async () => {
    const session = await getUser();

    return { user: session?.user ?? null };
  },
  component: StoreLayout,
  loader: loadStoreChrome,
});
