import { Check } from 'lucide-react';
import { Checkbox as CheckboxPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Checkbox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        'grid size-[18px] shrink-0 place-items-center rounded-[5px] bg-page shadow-[inset_0_0_0_1.5px_var(--color-line)] data-[state=checked]:bg-sea data-[state=checked]:shadow-none',
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator>
        <Check aria-hidden="true" strokeWidth={3} className="size-3 text-on-bright" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
