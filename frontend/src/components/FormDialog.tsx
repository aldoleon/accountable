import { toast } from 'sonner';
import { ApiError, messageFor } from '@/lib/api';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent } from '@/components/ui/dialog';

/**
 * A dialog holding a form: "New deal" or "Edit deal". Its content mounts only
 * while it's open, so a form inside it starts fresh each time. The first field
 * has the focus, Esc or Cancel closes it, and the focus goes back to what opened it.
 */
export function FormDialog({
  open,
  onOpenChange,
  title,
  children,
  width,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  width?: number;
}) {
  const opener = useReturnFocus(open);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} width={width} onCloseAutoFocus={opener}>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** Cancel and Save at the foot of a form in a dialog. */
export function FormButtons({ saveLabel, saving }: { saveLabel: string; saving?: boolean }) {
  return (
    <div className="mt-6 flex justify-end gap-2">
      <DialogClose asChild>
        <Button variant="secondary">Cancel</Button>
      </DialogClose>
      <Button type="submit" disabled={saving}>
        {saveLabel}
      </Button>
    </div>
  );
}

/**
 * Remembers what had the focus when a dialog opened, and hands back a handler
 * that puts the focus back there when it closes.
 */
export function useReturnFocus(open: boolean) {
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (open) opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }, [open]);
  return (event: Event) => {
    const target = opener.current;
    if (target && target.isConnected && target !== document.body) {
      event.preventDefault();
      target.focus();
    }
  };
}

/** A form field: its label above, "Required" when it is, and its error or note under it. */
export function Field({
  id,
  label,
  required,
  error,
  note,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="flex items-baseline justify-between text-[13px] font-medium text-ink">
        {label}
        {required ? <span className="text-xs font-normal text-muted">Required</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-[13px] text-raspberry-text">
          {error}
        </p>
      ) : note ? (
        <p id={`${id}-note`} className="text-[13px] text-muted">
          {note}
        </p>
      ) : null}
    </div>
  );
}

/** The aria props that tie a field to its error or note. */
export function fieldAria(id: string, error?: string, note?: unknown) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : note ? `${id}-note` : undefined,
  } as const;
}

/**
 * Puts the server's field errors under their fields. Any other failure, or an
 * error for a field the form doesn't have, becomes a message at the bottom.
 */
export function showSaveError<F extends string>(
  error: unknown,
  fields: readonly F[],
  setError: (field: F, error: { message: string }) => void,
) {
  if (error instanceof ApiError && error.status === 422) {
    let shown = false;
    for (const [field, message] of Object.entries(error.fieldErrors)) {
      if ((fields as readonly string[]).includes(field)) {
        setError(field as F, { message });
        shown = true;
      }
    }
    if (shown) return;
  }
  toast.error(messageFor(error));
}
