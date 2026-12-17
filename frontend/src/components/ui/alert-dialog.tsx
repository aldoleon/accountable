import { AlertDialog as AlertDialogPrimitive } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { contentClass, overlayClass } from './dialog';

export const AlertDialog = AlertDialogPrimitive.Root;
export const AlertDialogCancel = AlertDialogPrimitive.Cancel;
export const AlertDialogAction = AlertDialogPrimitive.Action;

type AlertDialogContentProps = ComponentProps<typeof AlertDialogPrimitive.Content> & {
  title: ReactNode;
  description?: ReactNode;
};

/** A dialog that asks first. Cancel gets the focus when it opens. */
export function AlertDialogContent({ title, description, className, children, ...props }: AlertDialogContentProps) {
  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Overlay className={overlayClass} />
      <AlertDialogPrimitive.Content
        data-slot="alert-dialog-content"
        className={cn(contentClass, 'max-w-[460px]', className)}
        {...(description ? {} : { 'aria-describedby': undefined })}
        {...props}
      >
        <AlertDialogPrimitive.Title className="text-lg font-semibold tracking-[-0.01em]">
          {title}
        </AlertDialogPrimitive.Title>
        {description ? (
          <AlertDialogPrimitive.Description className="mt-2 text-sm text-ink">
            {description}
          </AlertDialogPrimitive.Description>
        ) : null}
        <div className="mt-6 flex justify-end gap-2">{children}</div>
      </AlertDialogPrimitive.Content>
    </AlertDialogPrimitive.Portal>
  );
}
