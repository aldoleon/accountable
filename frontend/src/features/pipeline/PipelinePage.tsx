import {
  DragDropContext,
  type DragStart,
  type DragUpdate,
  type DropResult,
  type ResponderProvided,
} from '@hello-pangea/dnd';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useNewDeal } from '@/app/newDeal';
import { ErrorState } from '@/components/EmptyState';
import { messageFor } from '@/lib/api';
import { count, money } from '@/lib/format';
import { stageName, type Stage } from '@/lib/stages';
import { useBoard, useMoveCard } from './api';
import { cardHeight, findCard, gapTop, type Board, type Card } from './board';
import { StageColumn, type CardActions } from './StageColumn';

const INSTRUCTIONS =
  'Press Enter to open the deal. Press Space to pick the card up, the arrow keys to move it within and between stages, ' +
  'Space to drop it, and Escape to put it back.';

type Drag = { id: number; stage: Stage | null; index: number };

function columnSize(board: Board, stage: Stage, draggedFrom: Stage) {
  const column = board.columns.find((c) => c.stage === stage)!;
  return stage === draggedFrom ? column.count : column.count + 1;
}

/** The board (spec 2.4): six stage columns, with cards moved by dragging, the keyboard or the Move to menu. */
export function PipelinePage() {
  const query = useBoard();
  const move = useMoveCard();
  const navigate = useNavigate();
  const openNewDeal = useNewDeal();
  const [drag, setDrag] = useState<Drag | null>(null);
  const board = query.data;

  const actions: CardActions = useMemo(
    () => ({
      onOpen: (card: Card) => void navigate(`/deals/${card.id}`),
      onMove: (card: Card, stage: Stage) => void move(card.id, stage, 0),
    }),
    [navigate, move],
  );

  const dragged = drag && board ? (findCard(board, drag.id)?.card ?? null) : null;

  // Each step of a keyboard or mouse drag is announced to screen readers (spec 2.6).
  const onDragStart = (start: DragStart, provided: ResponderProvided) => {
    const stage = start.source.droppableId as Stage;
    setDrag({ id: Number(start.draggableId), stage, index: start.source.index });
    const card = board && findCard(board, Number(start.draggableId));
    if (board && card) {
      provided.announce(
        `Picked up ${card.card.name} in ${stageName(stage)}, position ${start.source.index + 1} of ${columnSize(board, stage, stage)}. ` +
          'Use the arrow keys to move it, Space to drop it, or Escape to put it back.',
      );
    }
  };

  const onDragUpdate = (update: DragUpdate, provided: ResponderProvided) => {
    const to = update.destination;
    setDrag({ id: Number(update.draggableId), stage: (to?.droppableId as Stage) ?? null, index: to?.index ?? 0 });
    const card = board && findCard(board, Number(update.draggableId));
    if (!board || !card) return;
    const from = update.source.droppableId as Stage;
    provided.announce(
      to
        ? `${stageName(to.droppableId as Stage)}, position ${to.index + 1} of ${columnSize(board, to.droppableId as Stage, from)}.`
        : `${card.card.name} isn't over a stage. Dropping it here puts it back.`,
    );
  };

  const onDragEnd = (result: DropResult, provided: ResponderProvided) => {
    setDrag(null);
    const id = Number(result.draggableId);
    const from = result.source;
    const to = result.destination;
    const card = board && findCard(board, id);
    if (!card) return;
    if (!to || (to.droppableId === from.droppableId && to.index === from.index)) {
      provided.announce(
        `${card.card.name} is back in ${stageName(from.droppableId as Stage)}, position ${from.index + 1}.`,
      );
      return;
    }
    move(id, to.droppableId as Stage, to.index);
    provided.announce(`Moved ${card.card.name} to ${stageName(to.droppableId as Stage)}, position ${to.index + 1}.`);
  };

  return (
    <>
      <div className="mb-5 flex items-end justify-between gap-6">
        <h1 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.015em]">Pipeline</h1>
        {board ? (
          <dl className="flex items-end gap-8">
            <Figure label="Open pipeline" value={money(board.totals.open_value)} />
            <Figure label="Expected revenue" value={money(board.totals.expected)} />
            <Figure label="Open deals" value={count(board.totals.open_deals)} />
          </dl>
        ) : null}
      </div>
      {query.isPending ? <p className="py-10 text-center text-muted">Loading...</p> : null}
      {query.isError ? (
        <ErrorState className="panel" message={messageFor(query.error)} onRetry={() => void query.refetch()} />
      ) : null}
      {board ? (
        <DragDropContext
          onDragStart={onDragStart}
          onDragUpdate={onDragUpdate}
          onDragEnd={onDragEnd}
          dragHandleUsageInstructions={INSTRUCTIONS}
        >
          <div className="grid h-[calc(100vh-196px)] min-h-[480px] grid-cols-[repeat(6,minmax(210px,1fr))] gap-3.5">
            {board.columns.map((column) => (
              <StageColumn
                key={column.stage}
                column={column}
                openValue={board.totals.open_value}
                dragged={dragged}
                gap={
                  drag && dragged && drag.stage === column.stage
                    ? { top: gapTop(column.cards, drag.id, drag.index), height: cardHeight(dragged) }
                    : null
                }
                onAdd={openNewDeal}
                {...actions}
              />
            ))}
          </div>
        </DragDropContext>
      ) : null}
    </>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[13px] font-medium text-muted">{label}</dt>
      <dd className="num text-[22px] leading-[normal] font-semibold tracking-[-0.02em]">{value}</dd>
    </div>
  );
}
