import type { DraggableProvided, DraggableStateSnapshot } from '@hello-pangea/dnd';
import type { CSSProperties, KeyboardEvent } from 'react';
import { LateTag } from '@/components/Badges';
import { daysLate, longDate, money, shortDate } from '@/lib/format';
import { isOpen, STAGE_INFO, stageName, type Stage } from '@/lib/stages';
import { cn } from '@/lib/utils';
import { CARD_GAP, cardHeight, type Card } from './board';
import { MoveToMenu } from './MoveToMenu';

/** What a screen reader says for a card. */
function cardLabel(card: Card) {
  const parts = [card.name];
  if (card.organization_name) parts.push(card.organization_name);
  parts.push(money(card.value));
  if (isOpen(card.stage)) {
    parts.push(`${card.probability}% likely`, `closes ${longDate(card.close_date)}`);
    if (card.late) parts.push(daysLate(card.days_late));
  } else {
    parts.push(`${stageName(card.stage).toLowerCase()} ${longDate(card.close_date)}`);
  }
  return parts.join(', ');
}

type Props = {
  card: Card;
  provided: DraggableProvided;
  snapshot: DraggableStateSnapshot;
  /** Where the list draws it; left out for the copy that follows the pointer while dragging. */
  virtualStyle?: CSSProperties;
  onOpen: (card: Card) => void;
  onMove: (card: Card, stage: Stage) => void;
};

/**
 * One deal on the board. Open cards show the organization and the probability bar;
 * Won and Lost cards are compact. Heights come from the data alone (board.ts), so the
 * list can draw only the cards on screen.
 */
export function DealCard({ card, provided, snapshot, virtualStyle, onOpen, onMove }: Props) {
  const { innerRef, draggableProps, dragHandleProps } = provided;
  const open = isOpen(card.stage);
  const height = cardHeight(card);
  const dragging = snapshot.isDragging;
  const lifted = dragging && !snapshot.isDropAnimating;
  const dragStyle = draggableProps.style;
  const style: CSSProperties = dragging
    ? { ...dragStyle, marginBottom: CARD_GAP }
    : {
        ...virtualStyle,
        ...dragStyle,
        top: virtualStyle ? Number(virtualStyle.top) + 2 : undefined,
        left: 2,
        width: 'calc(100% - 4px)',
        height,
        marginBottom: CARD_GAP,
      };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && !dragging) onOpen(card);
  };

  return (
    <div ref={innerRef} {...draggableProps} style={style} className="group">
      {/* A button that opens the deal, and the handle for dragging it. */}
      <div
        role="button"
        tabIndex={0}
        {...dragHandleProps}
        aria-label={cardLabel(card)}
        onClick={() => onOpen(card)}
        onKeyDown={onKeyDown}
        className={cn(
          'h-full cursor-grab overflow-hidden rounded-card bg-panel shadow-(--shadow-card) hover:shadow-(--shadow-card-hover)',
          open ? 'p-3' : 'px-3 py-2.5',
          lifted && '-rotate-2 cursor-grabbing shadow-(--shadow-lifted) hover:shadow-(--shadow-lifted)',
        )}
      >
        <h3 title={card.name} className="truncate pr-6 text-sm leading-[1.3] font-semibold">
          {card.name}
        </h3>
        {open ? (
          <p className="mt-px truncate text-[12.5px] text-muted">{card.organization_name ?? 'No organization'}</p>
        ) : null}
        <div className="mt-2.5 grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1">
          <span className="num text-sm leading-[normal] font-semibold">{money(card.value)}</span>
          <span
            title={longDate(card.close_date)}
            className={cn(
              'num text-right text-[13px] leading-[normal]',
              card.late ? 'font-medium text-raspberry-text' : 'text-muted',
            )}
          >
            {shortDate(card.close_date)}
          </span>
          {open ? (
            <div className="num col-span-full flex items-center gap-2 text-[12px] leading-[normal] text-muted">
              <span className="h-1 flex-1 rounded-[2px] bg-page">
                <span
                  className="block h-full rounded-[2px]"
                  style={{ width: `${card.probability}%`, background: STAGE_INFO[card.stage].color }}
                />
              </span>
              {card.probability}%
            </div>
          ) : null}
        </div>
        {card.late ? <LateTag days={card.days_late} className="mt-2" /> : null}
      </div>
      {dragging ? null : (
        <MoveToMenu
          card={card}
          onMove={(stage) => onMove(card, stage)}
          className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
        />
      )}
    </div>
  );
}
