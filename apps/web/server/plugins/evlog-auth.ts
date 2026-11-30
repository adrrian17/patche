import { createAuth } from "@patche/auth";
import { createAuthMiddleware } from "evlog/better-auth";
import { useLogger } from "evlog/nitro/v3";
import { definePlugin } from "nitro";

export default definePlugin((nitroApp) => {
  const identify = createAuthMiddleware(createAuth(), {
    exclude: ["/api/auth/**"],
    maskEmail: true,
  });

  nitroApp.hooks.hook("request", async (event) => {
    const path = new URL(event.req.url).pathname;

    await identify(useLogger(event), event.req.headers, path);
  });
});
