import { Link } from 'react-router';
import { LateTag, StageLabel } from '@/components/Badges';
import { longDate, money } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { DealSummary } from './api';

/** A compact list of deals, for the organization and contact pages. */
export function DealList({ deals, empty }: { deals: DealSummary[]; empty: string }) {
  if (deals.length === 0) return <p className="text-muted">{empty}</p>;
  return (
    <ul className="-mx-2">
      {deals.map((deal) => (
        <li key={deal.id} className="rounded-[10px] px-2 py-2.5 even:bg-soft">
          <div className="flex items-baseline justify-between gap-3">
            <Link to={`/deals/${deal.id}`} className="min-w-0 truncate font-semibold text-link hover:underline">
              {deal.name}
            </Link>
            <span className="num shrink-0">{money(deal.value)}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[13px]">
            <StageLabel stage={deal.stage} />
            <span className="flex items-center gap-2">
              <span className={cn('num', deal.late ? 'text-raspberry-text' : 'text-muted')}>
                {longDate(deal.close_date)}
              </span>
              {deal.late ? <LateTag days={deal.days_late} /> : null}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
