import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { api, messageFor } from '@/lib/api';
import { todayIso } from '@/lib/format';
import type { Stage } from '@/lib/stages';
import { moveCard, type Board, type Card } from './board';

export const BOARD_KEY = ['pipeline'] as const;

export function useBoard() {
  return useQuery({
    queryKey: BOARD_KEY,
    queryFn: ({ signal }) => api.get<Board>('/pipeline', undefined, signal),
  });
}

/**
 * Moving a card. The board changes straight away; then the move goes to the server.
 * Moves are sent one after another, in order, and the screen refreshes only once the
 * last queued move has finished, so a refetch never undoes a card still on its way.
 * If a move fails, the board goes back and a message says so.
 */
export function useMoveCard() {
  const client = useQueryClient();
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);

  return useCallback(
    (id: number, stage: Stage, index: number): Card | null => {
      const before = client.getQueryData<Board>(BOARD_KEY);
      if (!before) return null;
      const result = moveCard(before, id, stage, index, todayIso());
      if (!result) return null;
      void client.cancelQueries({ queryKey: BOARD_KEY });
      client.setQueryData(BOARD_KEY, result.board);
      pending.current += 1;
      queue.current = queue.current
        .then(() => api.post(`/deals/${id}/move`, { stage, after_id: result.afterId }))
        .catch((error: unknown) => {
          // Later moves may have changed the board since; the refresh below sorts those out.
          if (client.getQueryData(BOARD_KEY) === result.board) client.setQueryData(BOARD_KEY, before);
          toast.error(`Couldn't move ${result.card.name}. ${messageFor(error)}`);
        })
        .finally(() => {
          pending.current -= 1;
          // Other screens show the deal too: its stage, the dashboard's figures and timelines.
          if (pending.current === 0) void client.invalidateQueries();
        });
      return result.card;
    },
    [client],
  );
}
