import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

import { getUser } from "@/functions/get-user";

function AuthLayout() {
  return <Outlet />;
}

export const Route = createFileRoute("/_auth")({
  component: AuthLayout,
  beforeLoad: async ({ location }) => {
    const session = await getUser();

    if (!session) {
      if (
        location.pathname === "/dashboard" &&
        new URLSearchParams(location.searchStr).get("checkout") === "success"
      ) {
        throw redirect({
          to: "/login",
          search: { next: "/dashboard?checkout=success" },
        });
      }

      throw redirect({
        to: "/login",
      });
    }

    return { session };
  },
  loader: ({ context }) => {
    if (!context.session) {
      throw redirect({
        to: "/login",
      });
    }
  },
});
