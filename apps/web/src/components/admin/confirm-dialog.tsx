import { Button } from "@patche/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@patche/ui/components/dialog";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

interface ConfirmDialogProps {
  children: ReactNode;
  confirmLabel: string;
  description: ReactNode;
  onConfirm: () => Promise<void>;
  pendingLabel: string;
  title: string;
  trigger: ReactElement;
}

/** Asks once before an action that cannot be undone. */
export function ConfirmDialog({
  children,
  confirmLabel,
  description,
  onConfirm,
  pendingLabel,
  title,
  trigger,
}: ConfirmDialogProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function confirm() {
    setPending(true);
    await onConfirm().finally(() => setPending(false));
    setOpen(false);
  }

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger render={trigger}>{children}</DialogTrigger>
      <DialogContent role="alertdialog">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancelar
          </DialogClose>
          <Button
            className="bg-red-700 text-white hover:bg-red-800!"
            disabled={pending}
            onClick={confirm}
          >
            {pending ? pendingLabel : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
