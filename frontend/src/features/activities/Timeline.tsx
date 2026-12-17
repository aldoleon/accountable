import { EmptyState, ErrorState } from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { messageFor } from '@/lib/api';
import { ActivityComposer } from './ActivityComposer';
import { ActivityItem } from './ActivityItem';
import { useTimeline, type RecordKind } from './api';

/**
 * A record's activities and stage changes, newest first, 50 at a time. Contacts
 * and deals have a form at the top for logging a new one; an organization's
 * activities are logged on its contacts and deals.
 */
export function Timeline({ kind, id }: { kind: RecordKind; id: number }) {
  const timeline = useTimeline(kind, id);
  const entries = timeline.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <section className="panel" aria-labelledby="timeline-title">
      <h2 id="timeline-title" className="mb-4 text-lg font-semibold tracking-[-0.01em]">
        Activity
      </h2>
      {kind === 'organization' ? null : <ActivityComposer record={{ kind, id }} />}
      <div className={kind === 'organization' ? '' : 'mt-3'}>
        {timeline.isPending ? (
          <p className="py-8 text-center text-muted">Loading...</p>
        ) : timeline.isError && !timeline.data ? (
          <ErrorState message={messageFor(timeline.error)} onRetry={() => void timeline.refetch()} />
        ) : entries.length === 0 ? (
          <EmptyState
            className="py-8"
            title="Nothing logged yet"
            text={kind === 'organization' ? 'Activities logged on its contacts and deals show here.' : undefined}
          />
        ) : (
          <ol aria-label="Timeline, newest first">
            {entries.map((entry) => (
              <li key={entry.id}>
                <ActivityItem entry={entry} home={{ kind, id }} />
              </li>
            ))}
          </ol>
        )}
        {timeline.hasNextPage ? (
          <div className="mt-3 flex justify-center">
            <Button
              variant="secondary"
              onClick={() => void timeline.fetchNextPage()}
              disabled={timeline.isFetchingNextPage}
            >
              Show older
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
