import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function EmptyState({
  title,
  text,
  action,
  className,
}: {
  title: string;
  text?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('px-6 py-12 text-center', className)}>
      <p className="font-serif text-[26px] leading-tight">{title}</p>
      {text ? <p className="mt-1.5 text-muted">{text}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

/** A failed load: its message and a button to try again. */
export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry: () => void;
  className?: string;
}) {
  return (
    <div role="alert" className={cn('px-6 py-12 text-center', className)}>
      <p className="text-ink">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex h-9 items-center rounded-control bg-page px-4 text-sm font-semibold text-ink hover:bg-grid"
      >
        Try again
      </button>
    </div>
  );
}
