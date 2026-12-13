import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export const fieldClass =
  'w-full rounded-control bg-soft px-3 text-sm text-ink shadow-[inset_0_0_0_1px_var(--color-line)] placeholder:text-muted disabled:opacity-60 aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-raspberry-text)]';

export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return <input data-slot="input" type={type} className={cn(fieldClass, 'h-10', className)} {...props} />;
}
