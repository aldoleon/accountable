import { CircleAlert, Mail, Phone, StickyNote } from 'lucide-react';
import { toast } from 'sonner';
import { Checkbox } from '@/components/ui/checkbox';
import { RecordLink } from '@/features/activities/ActivityItem';
import { useUpdateActivity } from '@/features/activities/api';
import { messageFor } from '@/lib/api';
import { count, longDate, shortDate } from '@/lib/format';
import { TYPE_NAMES, type ActivityType } from '@/lib/stages';
import { cn } from '@/lib/utils';
import type { Dashboard, FollowUp } from './api';

const TYPE_ICONS: Partial<Record<ActivityType, typeof Phone>> = { note: StickyNote, call: Phone, email: Mail };

const GROUPS = [
  { key: 'overdue', title: 'Overdue' },
  { key: 'today', title: 'Today' },
  { key: 'week', title: 'Next 7 days' },
] as const;

/** Overdue follow-ups and those due in the next 7 days, each with a Done checkbox. */
export function FollowUps({ followUps }: { followUps: Dashboard['follow_ups'] }) {
  const all = [...followUps.overdue, ...followUps.upcoming];
  return (
    <section aria-labelledby="follow-ups-title">
      <h2 id="follow-ups-title" className="text-[18px] font-semibold tracking-[-0.01em]">
        Follow-ups
      </h2>
      <div className="mt-3 mb-2 flex gap-2.5">
        <div className="flex-1 rounded-[12px] bg-soft px-3 py-2.5">
          <b className="num block text-[22px] leading-[normal] font-semibold text-raspberry-text">
            {count(followUps.overdue.length)}
          </b>
          <span className="text-[12px] text-muted">Overdue</span>
        </div>
        <div className="flex-1 rounded-[12px] bg-soft px-3 py-2.5">
          <b className="num block text-[22px] leading-[normal] font-semibold">{count(followUps.upcoming.length)}</b>
          <span className="text-[12px] text-muted">Due in the next 7 days</span>
        </div>
      </div>
      {GROUPS.map(({ key, title }) => {
        const items = all.filter((f) => f.group === key);
        if (!items.length) return null;
        return (
          <div key={key}>
            <h3
              className={cn(
                'mt-3.5 mb-0.5 flex items-center gap-1.5 text-[13px] font-semibold',
                key === 'overdue' ? 'text-raspberry-text' : 'text-muted',
              )}
            >
              {key === 'overdue' ? <CircleAlert aria-hidden="true" className="size-3.5" /> : null}
              {title}
            </h3>
            <ul aria-label={`${title} follow-ups`}>
              {items.map((item) => (
                <FollowUpRow key={item.id} item={item} />
              ))}
            </ul>
          </div>
        );
      })}
      {followUps.upcoming.length === 0 ? (
        <p className="mt-3.5 text-[13px] text-muted">Nothing due in the next 7 days.</p>
      ) : null}
    </section>
  );
}

function FollowUpRow({ item }: { item: FollowUp }) {
  const update = useUpdateActivity();
  const Icon = TYPE_ICONS[item.type] ?? StickyNote;
  return (
    <li className="grid grid-cols-[20px_minmax(0,1fr)_auto] items-start gap-2.5 rounded-[10px] px-1.5 py-2 hover:bg-soft">
      <Checkbox
        className="mt-px"
        aria-label={`Done: ${item.description ?? TYPE_NAMES[item.type]}`}
        // Ticks straight away; the refreshed dashboard then leaves the follow-up out.
        checked={update.isPending || update.isSuccess}
        disabled={update.isPending}
        onCheckedChange={(checked) =>
          checked === true &&
          update.mutate({ id: item.id, done: true }, { onError: (error) => toast.error(messageFor(error)) })
        }
      />
      <div className="min-w-0">
        <p className="break-words">{item.description}</p>
        <div className="mt-px flex items-center gap-1.5 text-[13px] text-muted">
          <Icon aria-hidden="true" className="size-[13px] shrink-0" />
          <span className="sr-only">{TYPE_NAMES[item.type]} on</span>
          <RecordLink record={item.record} />
        </div>
      </div>
      <time
        dateTime={item.follow_up_date}
        title={longDate(item.follow_up_date)}
        className={cn(
          'num mt-0.5 text-[12px] font-medium whitespace-nowrap',
          item.group === 'overdue' ? 'text-raspberry-text' : 'text-muted',
        )}
      >
        {item.group === 'today' ? 'Today' : shortDate(item.follow_up_date)}
      </time>
    </li>
  );
}
