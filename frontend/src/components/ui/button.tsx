import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap transition-colors disabled:opacity-55 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-sea text-on-bright hover:bg-sea-hover',
        secondary: 'bg-page text-ink hover:bg-grid',
        ghost: 'font-medium text-ink hover:bg-page',
        danger: 'bg-alert-fill text-white hover:bg-raspberry-hover',
        link: 'h-auto px-0 font-medium text-link hover:underline',
      },
      size: {
        default: 'h-9 px-4 text-sm [&_svg]:size-4',
        sm: 'h-8 px-3 text-[13px] [&_svg]:size-4',
        icon: 'size-8 rounded-lg [&_svg]:size-4',
      },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
);

type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild = false, type, ...props }: ButtonProps) {
  const Component = asChild ? Slot.Root : 'button';
  return (
    <Component
      data-slot="button"
      type={asChild ? undefined : (type ?? 'button')}
      className={cn(buttonVariants({ variant, size }), variant === 'link' && 'h-auto px-0', className)}
      {...props}
    />
  );
}

export { buttonVariants };
