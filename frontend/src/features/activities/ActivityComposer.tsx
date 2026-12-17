import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ApiError, messageFor } from '@/lib/api';
import { dateTimeInput } from '@/lib/format';
import { TYPE_NAMES, type LoggedType } from '@/lib/stages';
import { hasHappened, TypeButtons } from './fields';
import { useLogActivity } from './api';

type Errors = { description?: string; when?: string; follow_up_date?: string };

/** The id of the description field, so "Log activity" can jump to it. */
export const COMPOSER_ID = 'activity-description';

/**
 * Logs a note, call or email on a contact or deal. "When" starts at now; left
 * alone, the server uses the moment it's saved. Ctrl+Enter or Cmd+Enter saves.
 */
export function ActivityComposer({ record }: { record: { kind: 'contact' | 'deal'; id: number } }) {
  const log = useLogActivity(record);
  const [type, setType] = useState<LoggedType>('note');
  const [description, setDescription] = useState('');
  const [when, setWhen] = useState(() => dateTimeInput(new Date()));
  const [whenEdited, setWhenEdited] = useState(false);
  const [followUp, setFollowUp] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  function save(event?: FormEvent) {
    event?.preventDefault();
    if (log.isPending) return;
    const found: Errors = {};
    const text = description.trim();
    if (!text) found.description = 'Enter a description';
    else if (text.length > 5000) found.description = 'Use 5,000 characters or fewer';
    if (whenEdited && !when) found.when = 'Enter a date and time';
    else if (whenEdited && !hasHappened(when)) found.when = 'Pick a time that has already happened';
    setErrors(found);
    if (Object.keys(found).length) {
      document
        .getElementById(found.description ? COMPOSER_ID : found.when ? 'activity-when' : 'activity-follow-up')
        ?.focus();
      return;
    }
    log.mutate(
      {
        type,
        description: text,
        happened_at: whenEdited ? new Date(when).toISOString() : undefined,
        follow_up_date: followUp || null,
      },
      {
        onSuccess: () => {
          toast.success(`${TYPE_NAMES[type]} saved`);
          setDescription('');
          setFollowUp('');
          setWhen(dateTimeInput(new Date()));
          setWhenEdited(false);
        },
        onError: (error) => {
          if (error instanceof ApiError && error.status === 422) {
            const f = error.fieldErrors;
            if (f.description || f.happened_at || f.follow_up_date) {
              setErrors({ description: f.description, when: f.happened_at, follow_up_date: f.follow_up_date });
              return;
            }
          }
          toast.error(messageFor(error));
        },
      },
    );
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) save(event);
  }

  return (
    <form noValidate onSubmit={save} className="rounded-card bg-soft p-4" aria-label="Log activity">
      <TypeButtons value={type} onChange={setType} />
      <div className="mt-3">
        <Textarea
          id={COMPOSER_ID}
          rows={3}
          aria-label="Description"
          placeholder={
            type === 'note'
              ? 'Write a note'
              : type === 'call'
                ? 'What was said on the call'
                : 'What the email was about'
          }
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => !whenEdited && setWhen(dateTimeInput(new Date()))}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? 'activity-description-error' : undefined}
          className="bg-panel"
        />
        {errors.description ? (
          <p id="activity-description-error" className="mt-1.5 text-[13px] text-raspberry-text">
            {errors.description}
          </p>
        ) : null}
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <label htmlFor="activity-when" className="text-[13px] font-medium">
            When
          </label>
          <Input
            id="activity-when"
            type="datetime-local"
            value={when}
            max={dateTimeInput(new Date())}
            onChange={(e) => {
              setWhen(e.target.value);
              setWhenEdited(true);
            }}
            onKeyDown={onKeyDown}
            aria-invalid={errors.when ? true : undefined}
            aria-describedby={errors.when ? 'activity-when-error' : undefined}
            className="num w-56 bg-panel"
          />
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="activity-follow-up" className="text-[13px] font-medium">
            Follow-up date
          </label>
          <Input
            id="activity-follow-up"
            type="date"
            value={followUp}
            onChange={(e) => setFollowUp(e.target.value)}
            onKeyDown={onKeyDown}
            aria-invalid={errors.follow_up_date ? true : undefined}
            aria-describedby={errors.follow_up_date ? 'activity-follow-up-error' : undefined}
            className="num w-44 bg-panel"
          />
        </div>
        <Button type="submit" className="ml-auto" disabled={log.isPending}>
          Save {TYPE_NAMES[type].toLowerCase()}
        </Button>
      </div>
      {errors.when ? (
        <p id="activity-when-error" className="mt-1.5 text-[13px] text-raspberry-text">
          {errors.when}
        </p>
      ) : null}
      {errors.follow_up_date ? (
        <p id="activity-follow-up-error" className="mt-1.5 text-[13px] text-raspberry-text">
          {errors.follow_up_date}
        </p>
      ) : null}
    </form>
  );
}
