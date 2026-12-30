import { count } from '@/lib/format';
import { cn } from '@/lib/utils';

export type FilterOption = { value: string; label: string; count?: number };

/** A row of buttons for a filter, each with its count. The pressed one is the filter in use. */
export function FilterButtons({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-control bg-panel p-1">
      {options.map((option) => {
        const pressed = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex h-8 items-center gap-2 rounded-lg px-3 text-[13px] font-medium',
              pressed ? 'bg-selected text-on-selected' : 'text-ink hover:bg-page',
            )}
          >
            {option.label}
            {option.count !== undefined ? ' ' : null}
            {option.count !== undefined ? (
              <span className={cn('num text-xs', pressed ? 'text-on-selected-quiet' : 'text-muted')}>
                {count(option.count)}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
