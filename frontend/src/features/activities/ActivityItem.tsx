import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Mail, MoreHorizontal, Pencil, Phone, StickyNote, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { DeleteDialog } from '@/components/DeleteDialog';
import { Field, fieldAria, FormButtons, FormDialog, showSaveError } from '@/components/FormDialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { messageFor } from '@/lib/api';
import { dateTime, dateTimeInput, longDate, relativeTime, todayIso } from '@/lib/format';
import { LOGGED_TYPES, stageName, TYPE_NAMES, type ActivityType, type LoggedType } from '@/lib/stages';
import { cn } from '@/lib/utils';
import { useUpdateActivity, type Entry, type RecordKind } from './api';
import { hasHappened, TypeButtons } from './fields';

const ICONS: Record<ActivityType, typeof StickyNote> = {
  note: StickyNote,
  call: Phone,
  email: Mail,
  stage_change: ArrowRight,
};

export function ActivityIcon({ type }: { type: ActivityType }) {
  const Icon = ICONS[type];
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-7 shrink-0 place-items-center rounded-full',
        type === 'stage_change' ? 'bg-sea-tint text-sea-text' : 'bg-soft text-ink',
      )}
    >
      <Icon className="size-3.5" />
    </span>
  );
}

/** What an entry says: its description, or for a stage change, "Moved from Proposal to Won". */
export function entryText(entry: Pick<Entry, 'type' | 'description' | 'from_stage' | 'to_stage'>) {
  if (entry.type === 'stage_change' && !entry.description && entry.from_stage && entry.to_stage) {
    return `Moved from ${stageName(entry.from_stage)} to ${stageName(entry.to_stage)}`;
  }
  return entry.description ?? '';
}

/** A link to the contact or deal an entry is logged on. */
export function RecordLink({ record }: { record: Entry['record'] }) {
  return (
    <Link
      to={`/${record.kind === 'contact' ? 'contacts' : 'deals'}/${record.id}`}
      className="text-link hover:underline"
    >
      {record.name}
    </Link>
  );
}

/**
 * One timeline entry. When it comes from another record, it names that record:
 * "Call on Fleet tracking rollout". Activities have Edit and Delete in a menu;
 * stage changes have neither.
 */
export function ActivityItem({ entry, home }: { entry: Entry; home: { kind: RecordKind; id: number } }) {
  const fromElsewhere = !(entry.record.kind === home.kind && entry.record.id === home.id);
  const logged = entry.type !== 'stage_change';
  return (
    <div className="grid grid-cols-[28px_minmax(0,1fr)_auto] gap-3 rounded-[10px] px-2 py-3 hover:bg-soft">
      <ActivityIcon type={entry.type} />
      <div className="min-w-0">
        <p className="break-words whitespace-pre-line">{entryText(entry)}</p>
        <p className="mt-0.5 text-[13px] text-muted">
          {TYPE_NAMES[entry.type]}
          {fromElsewhere ? (
            <>
              {' on '}
              <RecordLink record={entry.record} />
            </>
          ) : null}
          {' · '}
          <time dateTime={entry.happened_at} title={dateTime(entry.happened_at)}>
            {relativeTime(entry.happened_at)}
          </time>
        </p>
        {entry.follow_up_date ? <FollowUpLine entry={entry} /> : null}
      </div>
      <div className="-my-1">{logged ? <EntryMenu entry={entry as Entry & { type: LoggedType }} /> : null}</div>
    </div>
  );
}

function FollowUpLine({ entry }: { entry: Entry }) {
  const update = useUpdateActivity();
  // Shows the new state straight away, until the refreshed timeline has it.
  const done = update.isPending ? !!update.variables?.done : entry.done;
  const overdue = !done && entry.follow_up_date! < todayIso();
  const id = `follow-up-done-${entry.id}`;
  return (
    <div className="mt-2 flex items-center gap-3 text-[13px]">
      <span className={overdue ? 'text-raspberry-text' : 'text-muted'}>
        Follow up <span className="num">{longDate(entry.follow_up_date!)}</span>
        {overdue ? <span className="ml-1.5 font-semibold">Overdue</span> : null}
      </span>
      <span className="flex items-center gap-1.5">
        <Checkbox
          id={id}
          checked={done}
          onCheckedChange={(checked) =>
            update.mutate(
              { id: entry.id, done: checked === true },
              { onError: (error) => toast.error(messageFor(error)) },
            )
          }
        />
        <label htmlFor={id} className="cursor-pointer text-ink">
          Done
        </label>
      </span>
    </div>
  );
}

function EntryMenu({ entry }: { entry: Entry & { type: LoggedType } }) {
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  // The menu hands the focus back to its button as it closes; the dialog opens after that,
  // so it returns the focus there too.
  const chosen = useRef<'edit' | 'delete' | null>(null);
  const kind = TYPE_NAMES[entry.type].toLowerCase();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Edit or delete this ${kind}`}>
            <MoreHorizontal aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          onCloseAutoFocus={() => {
            const next = chosen.current;
            chosen.current = null;
            if (next) setTimeout(() => setDialog(next), 0);
          }}
        >
          <DropdownMenuItem onSelect={() => (chosen.current = 'edit')}>
            <Pencil aria-hidden="true" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem tone="danger" onSelect={() => (chosen.current = 'delete')}>
            <Trash2 aria-hidden="true" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <FormDialog
        open={dialog === 'edit'}
        onOpenChange={(open) => setDialog(open ? 'edit' : null)}
        title={`Edit ${kind}`}
      >
        <EditActivityFields entry={entry} onSaved={() => setDialog(null)} />
      </FormDialog>
      <DeleteDialog
        target={{ kind: 'activity', id: entry.id, type: entry.type }}
        open={dialog === 'delete'}
        onOpenChange={(open) => setDialog(open ? 'delete' : null)}
      />
    </>
  );
}

const schema = z.object({
  type: z.enum(LOGGED_TYPES),
  description: z.string().trim().min(1, 'Enter a description').max(5000, 'Use 5,000 characters or fewer'),
  when: z
    .string()
    .min(1, 'Enter a date and time')
    .refine((value) => hasHappened(value), 'Pick a time that has already happened'),
  follow_up_date: z.string(),
});
type Values = z.infer<typeof schema>;

function EditActivityFields({ entry, onSaved }: { entry: Entry & { type: LoggedType }; onSaved: () => void }) {
  const update = useUpdateActivity();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      type: entry.type,
      description: entry.description ?? '',
      when: dateTimeInput(entry.happened_at),
      follow_up_date: entry.follow_up_date ?? '',
    },
  });
  const errors = form.formState.errors;
  const type = useWatch({ control: form.control, name: 'type' });
  const startingWhen = dateTimeInput(entry.happened_at);

  const submit = form.handleSubmit((values) =>
    update.mutate(
      {
        id: entry.id,
        type: values.type,
        description: values.description,
        // Unchanged, the time keeps its seconds.
        ...(values.when === startingWhen ? {} : { happened_at: new Date(values.when).toISOString() }),
        follow_up_date: values.follow_up_date || null,
      },
      {
        onSuccess: () => {
          toast.success(`${TYPE_NAMES[values.type]} saved`);
          onSaved();
        },
        onError: (error) =>
          showSaveError(error, ['type', 'description', 'happened_at', 'follow_up_date'] as const, (field, e) =>
            form.setError(field === 'happened_at' ? 'when' : field, e),
          ),
      },
    ),
  );

  return (
    <form noValidate onSubmit={submit}>
      <div className="grid gap-4">
        <Controller
          control={form.control}
          name="type"
          render={({ field }) => <TypeButtons value={field.value} onChange={field.onChange} />}
        />
        <Field id="edit-activity-description" label="Description" required error={errors.description?.message}>
          <Textarea
            rows={4}
            {...fieldAria('edit-activity-description', errors.description?.message)}
            {...form.register('description')}
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field id="edit-activity-when" label="When" required error={errors.when?.message}>
            <Input
              type="datetime-local"
              className="num"
              max={dateTimeInput(new Date())}
              {...fieldAria('edit-activity-when', errors.when?.message)}
              {...form.register('when')}
            />
          </Field>
          <Field id="edit-activity-follow-up" label="Follow-up date" error={errors.follow_up_date?.message}>
            <Input
              type="date"
              className="num"
              {...fieldAria('edit-activity-follow-up', errors.follow_up_date?.message)}
              {...form.register('follow_up_date')}
            />
          </Field>
        </div>
      </div>
      <FormButtons saveLabel={`Save ${TYPE_NAMES[type].toLowerCase()}`} saving={update.isPending} />
    </form>
  );
}
