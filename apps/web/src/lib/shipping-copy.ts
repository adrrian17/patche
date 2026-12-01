import type { ShippingOffer } from "@patche/payments/shipping";

import { formatMoney, formatRoundMoney } from "@/lib/format";

// `null` means the offer could not be loaded, so the copy promises nothing
// about price.

export function shippingBannerText(offer: ShippingOffer | null): string {
  switch (offer?.kind) {
    case "free": {
      return "Envío gratis a todo México.";
    }

    case "freeFrom": {
      return `Envío gratis a todo México en pedidos a partir de ${formatRoundMoney(offer.minimumAmount)}.`;
    }

    case "flat": {
      return "Envío a todo México con tarifa fija.";
    }

    default: {
      return "Envío a todo México.";
    }
  }
}

export function shippingFooterDetail(offer: ShippingOffer | null): string {
  switch (offer?.kind) {
    case "free": {
      return "Gratis en todo el país";
    }

    case "freeFrom": {
      return `Gratis desde ${formatMoney(offer.minimumAmount)}`;
    }

    case "flat": {
      return "Tarifa fija en todo el país";
    }

    default: {
      return "A todo el país";
    }
  }
}

export function cartShippingNote(offer: ShippingOffer | null): string {
  const digital = "Los productos digitales no pagan envío.";

  switch (offer?.kind) {
    case "free": {
      return `Envío gratis. ${digital}`;
    }

    case "freeFrom": {
      return `Envío gratis en pedidos a partir de ${formatRoundMoney(offer.minimumAmount)}. ${digital}`;
    }

    case "flat": {
      return `Envío con tarifa fija. ${digital}`;
    }

    default: {
      return digital;
    }
  }
}
