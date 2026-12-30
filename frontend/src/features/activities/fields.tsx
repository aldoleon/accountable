import { LOGGED_TYPES, TYPE_NAMES, type LoggedType } from '@/lib/stages';
import { cn } from '@/lib/utils';

/** "Not later than now", allowing for a clock a little ahead of the server's. */
export function hasHappened(value: string, now = new Date()) {
  const when = new Date(value);
  return !Number.isNaN(when.getTime()) && when.getTime() <= now.getTime() + 60_000;
}

/** Note, Call or Email as three buttons. */
export function TypeButtons({ value, onChange }: { value: LoggedType; onChange: (type: LoggedType) => void }) {
  return (
    <div role="group" aria-label="Type" className="inline-flex gap-1 rounded-control bg-page p-1">
      {LOGGED_TYPES.map((type) => (
        <button
          key={type}
          type="button"
          aria-pressed={value === type}
          onClick={() => onChange(type)}
          className={cn(
            'h-8 rounded-lg px-3 text-[13px] font-medium',
            value === type ? 'bg-panel text-ink shadow-(--shadow-card)' : 'text-ink hover:bg-grid',
          )}
        >
          {TYPE_NAMES[type]}
        </button>
      ))}
    </div>
  );
}
