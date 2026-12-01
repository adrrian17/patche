import type { ShippingOffer } from "@patche/payments/shipping";

import { formatMoney } from "@/lib/format";

// `null` means the offer could not be loaded, so the copy promises nothing
// about price.

export function shippingBannerText(offer: ShippingOffer | null): string {
  switch (offer?.kind) {
    case "free": {
      return "Envío gratis a todo México.";
    }

    case "freeFrom": {
      return `Envío gratis a todo México en pedidos desde ${formatMoney(offer.minimumAmount)}.`;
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

export function shippingTermsText(offer: ShippingOffer | null): string {
  switch (offer?.kind) {
    case "free": {
      return "Enviamos gratis a todo México, sin importar cuántos productos lleves.";
    }

    case "freeFrom": {
      return `Enviamos gratis a todo México en pedidos desde ${formatMoney(offer.minimumAmount)}. Debajo de ese monto se cobra una sola tarifa fija por pedido.`;
    }

    case "flat": {
      return "Enviamos a todo México con una sola tarifa fija por pedido, sin importar cuántos productos lleves.";
    }

    default: {
      return "Enviamos a todo México.";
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
      return `Envío gratis en pedidos desde ${formatMoney(offer.minimumAmount)}; debajo de ese monto, tarifa fija. ${digital}`;
    }

    case "flat": {
      return `Envío con tarifa fija. ${digital}`;
    }

    default: {
      return digital;
    }
  }
}
