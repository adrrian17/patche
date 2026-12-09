import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { cancelCustomerCheckoutReservation } from "@/lib/payments.server";
import { authenticatedMiddleware } from "@/middleware/authenticated";

export const cancelCheckoutReservation = createServerFn({ method: "POST" })
  .middleware([authenticatedMiddleware])
  .validator(z.object({ reservationId: z.string().min(1).max(64) }))
  .handler(async ({ context, data }) => {
    await cancelCustomerCheckoutReservation(
      context.session.user.id,
      data.reservationId
    );
  });
