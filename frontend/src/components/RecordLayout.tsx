import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { ApiError, messageFor } from '@/lib/api';
import { EmptyState, ErrorState } from './EmptyState';

/** The link back to a record's table, above its header. */
export function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-link hover:underline">
      <ArrowLeft aria-hidden="true" className="size-4" />
      {children}
    </Link>
  );
}

/** A record page's header panel: its name, key facts and actions. */
export function RecordHeader({
  title,
  badge,
  facts,
  actions,
}: {
  title: string;
  badge?: ReactNode;
  facts: ReactNode;
  actions: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.015em] break-words">{title}</h1>
          {badge}
        </div>
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      </div>
      <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-4">{facts}</dl>
    </section>
  );
}

/** One key fact in a record's header. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-1 break-words">{children ?? <span className="text-muted">None</span>}</dd>
    </div>
  );
}

/** A panel beside the timeline, with its title and count. */
export function SidePanel({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  const id = `side-${title.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <section className="panel" aria-labelledby={id}>
      <h2 id={id} className="mb-3 flex items-baseline gap-2 text-lg font-semibold tracking-[-0.01em]">
        {title}
        {count !== undefined ? <span className="num text-[13px] font-medium text-muted">{count}</span> : null}
      </h2>
      {children}
    </section>
  );
}

/** What a record page shows when its record can't be loaded. */
export function RecordProblem({
  error,
  what,
  back,
  backLabel,
  onRetry,
}: {
  error: unknown;
  what: string;
  back: string;
  backLabel: string;
  onRetry: () => void;
}) {
  return (
    <>
      <BackLink to={back}>{backLabel}</BackLink>
      <div className="panel">
        {error instanceof ApiError && error.status === 404 ? (
          <EmptyState
            title={`${what} not found`}
            text="It may have been deleted."
            action={
              <Button asChild variant="secondary">
                <Link to={back}>Back to {backLabel.toLowerCase()}</Link>
              </Button>
            }
          />
        ) : (
          <ErrorState message={messageFor(error)} onRetry={onRetry} />
        )}
      </div>
    </>
  );
}

/** The record pages' layout: the timeline, with panels to its right. */
export function RecordColumns({ main, side }: { main: ReactNode; side?: ReactNode }) {
  return (
    <div className={side ? 'mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_440px]' : 'mt-5 max-w-[960px]'}>
      {main}
      {side ? <div className="grid gap-5">{side}</div> : null}
    </div>
  );
}
