import { Clock } from 'lucide-react';
import { daysLate } from '@/lib/format';
import { STAGE_INFO, STATUS_NAMES, type Stage, type Status } from '@/lib/stages';
import { cn } from '@/lib/utils';

/** A stage's color as a dot. Never the only sign of the stage. */
export function StageDot({ stage, className }: { stage: Stage; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-block size-2.5 shrink-0 rounded-full', className)}
      style={{ background: STAGE_INFO[stage].color }}
    />
  );
}

export function StageLabel({ stage, className }: { stage: Stage; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 whitespace-nowrap', className)}>
      <StageDot stage={stage} />
      {STAGE_INFO[stage].name}
    </span>
  );
}

const STATUS_STYLE: Record<Status, string> = {
  lead: 'bg-lead-tint text-lead-text',
  qualified: 'bg-qualified-tint text-qualified-text',
  customer: 'bg-customer-tint text-customer-text',
};

export function StatusChip({ status }: { status: Status }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        STATUS_STYLE[status],
      )}
    >
      {STATUS_NAMES[status]}
    </span>
  );
}

/** The Late tag on a late deal, with its days late. */
export function LateTag({ days, className }: { days: number; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-raspberry-text px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-white',
        className,
      )}
    >
      <Clock aria-hidden="true" className="size-3" />
      {daysLate(days)}
    </span>
  );
}
