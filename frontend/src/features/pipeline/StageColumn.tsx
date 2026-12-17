import { Draggable, Droppable, type DroppableProvided, type DroppableStateSnapshot } from '@hello-pangea/dnd';
import { Plus } from 'lucide-react';
import {
  createContext,
  forwardRef,
  memo,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Link } from 'react-router';
import { areEqual, VariableSizeList, type ListChildComponentProps } from 'react-window';
import { StageDot } from '@/components/Badges';
import { money } from '@/lib/format';
import { isOpen, STAGE_INFO, type Stage } from '@/lib/stages';
import { cn } from '@/lib/utils';
import { CARD_GAP, CARD_HEIGHT, cardHeight, type Card, type Column } from './board';
import { DealCard } from './DealCard';

/** Space above the first card, and below the last. */
const LIST_TOP = 2;
const LIST_BOTTOM = 14;
const LINK_HEIGHT = 28;

export type CardActions = { onOpen: (card: Card) => void; onMove: (card: Card, stage: Stage) => void };

/** Where the Sea Green gap shows in this column while a card is dragged over it. */
export type Gap = { top: number; height: number };

type Props = CardActions & {
  column: Column;
  openValue: number;
  /** The card being dragged anywhere on the board, for the size of the space it needs. */
  dragged: Card | null;
  gap: Gap | null;
  onAdd: (stage: Stage) => void;
};

/** One stage: its heading with the totals, then its cards, drawing only those on screen. */
export function StageColumn({ column, openValue, dragged, gap, onAdd, onOpen, onMove }: Props) {
  const { stage } = column;
  const info = STAGE_INFO[stage];
  const open = isOpen(stage);
  return (
    <section aria-labelledby={`stage-${stage}`} className="flex min-h-0 min-w-0 flex-col">
      <header className={cn('mb-2.5 rounded-stage px-3.5 pt-3.5 pb-3', open ? 'bg-panel' : 'bg-closed')}>
        <div className="flex items-center gap-2">
          <StageDot stage={stage} />
          <h2 id={`stage-${stage}`} className="text-sm font-semibold">
            {info.name}
          </h2>
          <span className="num text-[12px] font-medium text-muted" aria-label={`${column.count} deals`}>
            {column.count}
          </span>
          <button
            type="button"
            aria-label={`Add a deal at ${info.name}`}
            onClick={() => onAdd(stage)}
            className="ml-auto grid size-[26px] place-items-center rounded-[8px] text-ink hover:bg-page"
          >
            <Plus aria-hidden="true" className="size-4" />
          </button>
        </div>
        <p className="num mt-2 text-[20px] leading-[normal] font-semibold tracking-[-0.02em]">{money(column.value)}</p>
        <p className="text-[12px] text-muted">
          Expected <span className="num">{money(column.expected)}</span>
        </p>
        {open ? (
          <div
            role="img"
            aria-label={`${openValue ? Math.round((column.value / openValue) * 100) : 0}% of the open pipeline`}
            title="Share of the open pipeline"
            className="mt-2.5 h-1.5 overflow-hidden rounded-[3px] bg-page"
          >
            <span
              className="block h-full rounded-[3px]"
              style={{ width: `${openValue ? (column.value / openValue) * 100 : 0}%`, background: info.color }}
            />
          </div>
        ) : (
          <p className="mt-2 text-[12px] text-muted">Closed in the last 90 days</p>
        )}
      </header>
      <Droppable
        droppableId={stage}
        mode="virtual"
        renderClone={(provided, snapshot, rubric) => (
          <DealCard
            card={column.cards[rubric.source.index]}
            provided={provided}
            snapshot={snapshot}
            onOpen={onOpen}
            onMove={onMove}
          />
        )}
      >
        {(provided, snapshot) => (
          <CardList
            column={column}
            provided={provided}
            snapshot={snapshot}
            dragged={dragged}
            gap={gap}
            onOpen={onOpen}
            onMove={onMove}
          />
        )}
      </Droppable>
    </section>
  );
}

type RowData = CardActions & { cards: Card[]; stage: Stage; linkIndex: number | null };

/** One place in the list: a card, the space a dragged card needs, or the closed columns' link. */
const Row = memo(function Row({ index, style, data }: ListChildComponentProps<RowData>) {
  const card = data.cards[index];
  if (card) {
    return (
      <Draggable draggableId={String(card.id)} index={index} key={card.id}>
        {(provided, snapshot) => (
          <DealCard
            card={card}
            provided={provided}
            snapshot={snapshot}
            virtualStyle={style}
            onOpen={data.onOpen}
            onMove={data.onMove}
          />
        )}
      </Draggable>
    );
  }
  if (index === data.linkIndex) {
    const name = STAGE_INFO[data.stage].name.toLowerCase();
    return (
      <div style={{ ...style, top: Number(style.top) + LIST_TOP }} className="px-1 pt-1">
        <Link to={`/deals?stage=${data.stage}`} className="text-[13px] font-medium">
          All {name} deals
        </Link>
      </div>
    );
  }
  return null;
}, areEqual);

/** The Sea Green gap, drawn behind the cards inside the scrolling list. */
const GapContext = createContext<Gap | null>(null);

const Inner = forwardRef<HTMLDivElement, { style: CSSProperties; children?: ReactNode }>(function Inner(
  { style, children },
  ref,
) {
  const gap = useContext(GapContext);
  return (
    <div ref={ref} style={{ ...style, height: Number(style.height) + LIST_TOP + LIST_BOTTOM }}>
      {gap ? (
        <div
          aria-hidden="true"
          className="absolute rounded-card bg-sea-tint"
          style={{ top: gap.top + LIST_TOP, height: gap.height, left: 2, right: 2 }}
        />
      ) : null}
      {children}
    </div>
  );
});

type ListProps = CardActions & {
  column: Column;
  provided: DroppableProvided;
  snapshot: DroppableStateSnapshot;
  dragged: Card | null;
  gap: Gap | null;
};

function CardList({ column, provided, snapshot, dragged, gap, onOpen, onMove }: ListProps) {
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<VariableSizeList<RowData>>(null);
  const [height, setHeight] = useState(0);
  const { cards, stage } = column;
  // A card dragged in from another column needs one more place at the end of this list.
  const extra = snapshot.isUsingPlaceholder && dragged ? 1 : 0;
  const linkIndex = isOpen(stage) ? null : cards.length + extra;
  const itemCount = cards.length + extra + (linkIndex === null ? 0 : 1);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setHeight(Math.floor(entry.contentRect.height)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The list keeps each place's size; work them out again when the cards change.
  useLayoutEffect(() => list.current?.resetAfterIndex(0), [cards, extra, linkIndex]);

  const itemSize = (index: number) => {
    const card = cards[index];
    if (card) return cardHeight(card) + CARD_GAP;
    if (index === linkIndex) return LINK_HEIGHT;
    return dragged ? cardHeight(dragged) + CARD_GAP : 0;
  };

  return (
    <div ref={box} className="min-h-0 flex-1">
      <GapContext.Provider value={gap}>
        {/* Always drawn, so the drop area has its element from the start. */}
        <VariableSizeList<RowData>
          ref={list}
          outerRef={provided.innerRef}
          height={height}
          width="100%"
          itemCount={itemCount}
          itemSize={itemSize}
          estimatedItemSize={CARD_GAP + CARD_HEIGHT.open}
          itemData={{ cards, stage, linkIndex, onOpen, onMove }}
          itemKey={(index, data) => data.cards[index]?.id ?? `place-${index}`}
          innerElementType={Inner}
          overscanCount={4}
          className="[scrollbar-width:thin]"
        >
          {Row}
        </VariableSizeList>
      </GapContext.Provider>
    </div>
  );
}
