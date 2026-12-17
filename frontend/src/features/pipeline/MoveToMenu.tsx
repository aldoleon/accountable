import { MoreHorizontal } from 'lucide-react';
import { StageDot } from '@/components/Badges';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { STAGES, stageName, type Stage } from '@/lib/stages';
import type { Card } from './board';

/** Moves a card to another stage without dragging. It goes to the top of that column. */
export function MoveToMenu({
  card,
  onMove,
  className,
}: {
  card: Card;
  onMove: (stage: Stage) => void;
  className?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Move ${card.name}`}
        className={cn(
          'grid size-[26px] place-items-center rounded-[8px] text-ink hover:bg-page data-[state=open]:bg-page',
          className,
        )}
      >
        <MoreHorizontal aria-hidden="true" className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>Move to</DropdownMenuLabel>
        {STAGES.filter((s) => s !== card.stage).map((stage) => (
          <DropdownMenuItem key={stage} onSelect={() => onMove(stage)}>
            <StageDot stage={stage} />
            {stageName(stage)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
