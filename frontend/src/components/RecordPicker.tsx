import { useQuery } from '@tanstack/react-query';
import { Check, ChevronsUpDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { fieldClass } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { api, type Page } from '@/lib/api';
import { cn } from '@/lib/utils';

export type PickedRecord = {
  id: number;
  name: string;
  /** A contact's organization, so a deal can fill in an empty one. */
  organization?: { id: number; name: string } | null;
};

type Kind = 'organizations' | 'contacts';

type Row = { id: number; name: string; organization_id?: number | null; organization_name?: string | null };

function useDebounced<T>(value: T, delay = 150) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** A searchable picker for an organization or a contact, with a "No ..." choice. */
export function RecordPicker({
  id,
  kind,
  value,
  onChange,
  noneLabel,
  invalid,
  describedBy,
}: {
  id: string;
  kind: Kind;
  value: PickedRecord | null;
  onChange: (value: PickedRecord | null) => void;
  noneLabel: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const listId = `${id}-options`;
  const searchLabel = kind === 'organizations' ? 'Search organizations' : 'Search contacts';
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const options = useQuery({
    queryKey: [kind, 'picker', q],
    queryFn: ({ signal }) => api.get<Page<Row>>(`/${kind}`, { q, page_size: 20, sort: 'name' }, signal),
    enabled: open,
    staleTime: 10_000,
  });

  function choose(record: PickedRecord | null) {
    onChange(record);
    setOpen(false);
    setSearch('');
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cn(fieldClass, 'flex h-10 items-center justify-between gap-2 text-left')}
        >
          <span className={cn('truncate', !value && 'text-muted')}>{value ? value.name : noneLabel}</span>
          <ChevronsUpDown aria-hidden="true" className="size-4 shrink-0 text-muted" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        id={listId}
        aria-label={kind === 'organizations' ? 'Pick an organization' : 'Pick a contact'}
        className="w-[var(--radix-popover-trigger-width)] min-w-64 p-0"
      >
        {/* cmdk names its search box after this label. */}
        <Command shouldFilter={false} label={searchLabel}>
          <CommandInput value={search} onValueChange={setSearch} placeholder={searchLabel} />
          <CommandList>
            {search ? null : (
              <CommandItem value="none" onSelect={() => choose(null)}>
                <span className="text-muted">{noneLabel}</span>
                {!value ? <Check aria-hidden="true" className="ml-auto size-4" /> : null}
              </CommandItem>
            )}
            {(options.data?.items ?? []).map((row) => (
              <CommandItem
                key={row.id}
                value={String(row.id)}
                onSelect={() =>
                  choose({
                    id: row.id,
                    name: row.name,
                    organization:
                      row.organization_id && row.organization_name
                        ? { id: row.organization_id, name: row.organization_name }
                        : null,
                  })
                }
              >
                <span className="truncate">{row.name}</span>
                {row.organization_name ? (
                  <span className="ml-auto truncate pl-3 text-xs text-muted">{row.organization_name}</span>
                ) : null}
                {value?.id === row.id ? <Check aria-hidden="true" className="size-4 shrink-0" /> : null}
              </CommandItem>
            ))}
            {options.isSuccess ? <CommandEmpty>Nothing matches "{q}"</CommandEmpty> : null}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
