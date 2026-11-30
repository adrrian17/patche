import { describe, expect, it } from "vite-plus/test";

import { renderAuthEmail } from "./index";

describe(renderAuthEmail, () => {
  it.each(["verify-email", "reset-password"] as const)(
    "renders %s in branded HTML and plain text",
    async (purpose) => {
      const result = await renderAuthEmail({
        email: "cliente@example.com",
        expiresInMinutes: 10,
        url: "http://localhost:3001/api/auth/reset-password/test",
        purpose,
      });

      const resetUrl = "http://localhost:3001/api/auth/reset-password/test";

      for (const fragment of [
        purpose === "verify-email"
          ? "Verifica tu correo"
          : "Restablece tu contraseña",
        resetUrl,
        "http://localhost:3001/logo.png",
      ]) {
        expect(result.html).toContain(fragment);
      }

      for (const fragment of [
        purpose === "verify-email"
          ? "Verifica tu correo"
          : "Restablece tu contraseña",
        "Este enlace caduca en 10 minutos",
        resetUrl,
      ]) {
        expect(result.text).toContain(fragment);
      }
    }
  );
});
