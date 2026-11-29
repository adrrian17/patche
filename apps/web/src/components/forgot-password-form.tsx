import { Button } from "@patche/ui/components/button";
import { Input } from "@patche/ui/components/input";
import { Label } from "@patche/ui/components/label";
import { useState } from "react";

import { authClient } from "@/lib/auth-client";

export function ForgotPasswordForm({ onBack }: { onBack: () => void }) {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    setPending(true);
    setError(null);

    try {
      const { error: authError } = await authClient.requestPasswordReset({
        email: email.trim().toLowerCase(),
        redirectTo: new URL("/reset-password", window.location.origin).href,
      });

      if (authError) {
        setError("No pudimos enviar el correo. Inténtalo de nuevo más tarde.");
      } else {
        setSent(true);
      }
    } catch {
      setError("No pudimos enviar el correo. Inténtalo de nuevo.");
    }

    setPending(false);
  }

  return (
    <div className="w-full space-y-4">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">
        Cambiar contraseña
      </h1>
      {sent ? null : (
        <p className="text-muted-foreground text-sm">
          Escribe tu correo y te enviaremos un enlace para cambiar tu
          contraseña.
        </p>
      )}
      {sent ? (
        <output
          className="text-muted-foreground block text-sm"
          aria-live="polite"
        >
          Si existe una cuenta con ese correo, recibirás un enlace para crear o
          restablecer tu contraseña. Revisa tu bandeja de spam.
        </output>
      ) : (
        <form method="post" className="space-y-4" onSubmit={submit}>
          <Label htmlFor="recovery-email">Correo electrónico</Label>
          <Input
            className="border-field h-11 rounded-xl bg-white px-3.5"
            autoComplete="email"
            id="recovery-email"
            name="email"
            required
            type="email"
          />
          {error ? (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          ) : null}
          <Button
            className="h-11 w-full rounded-full text-base"
            disabled={pending}
            type="submit"
          >
            {pending ? "Enviando..." : "Enviar"}
          </Button>
        </form>
      )}
      <Button
        className="h-11 w-full rounded-full text-base"
        onClick={onBack}
        variant="link"
      >
        Volver a iniciar sesión
      </Button>
    </div>
  );
}
