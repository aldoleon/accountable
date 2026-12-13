import { ActivityIcon, entryText, RecordLink } from '@/features/activities/ActivityItem';
import { dateTime, relativeTime } from '@/lib/format';
import { TYPE_NAMES } from '@/lib/stages';
import type { Dashboard } from './api';

/** "2 hours ago" and "yesterday" read on after a comma; a weekday or date keeps its capital. */
function when(value: string) {
  const text = relativeTime(value);
  return /^(Yesterday|Just now|\d)/.test(text) ? text.toLowerCase() : text;
}

/** The newest timeline entries across everything, stage changes included. */
export function RecentActivity({ entries }: { entries: Dashboard['recent_activity'] }) {
  return (
    <section aria-labelledby="recent-title" className="mt-[26px]">
      <h2 id="recent-title" className="text-[18px] font-semibold tracking-[-0.01em]">
        Recent activity
      </h2>
      {entries.length ? (
        <ul className="mt-1.5">
          {entries.map((entry) => (
            <li key={entry.id} className="grid grid-cols-[28px_minmax(0,1fr)] gap-2.5 py-2">
              <ActivityIcon type={entry.type} />
              <div className="min-w-0">
                <p className="break-words">
                  <span className="sr-only">{TYPE_NAMES[entry.type]}: </span>
                  {entryText(entry)}
                </p>
                <p className="mt-px text-[13px] text-muted">
                  <RecordLink record={entry.record} />,{' '}
                  <time dateTime={entry.happened_at} title={dateTime(entry.happened_at)}>
                    {when(entry.happened_at)}
                  </time>
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[13px] text-muted">Nothing logged yet.</p>
      )}
    </section>
  );
}
