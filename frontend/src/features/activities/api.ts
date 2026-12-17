import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { ActivityType, LoggedType, Stage } from '@/lib/stages';

export type RecordKind = 'organization' | 'contact' | 'deal';

/** One timeline entry: a logged activity or a stage change. */
export type Entry = {
  id: number;
  type: ActivityType;
  description: string | null;
  from_stage: Stage | null;
  to_stage: Stage | null;
  happened_at: string;
  follow_up_date: string | null;
  done: boolean;
  /** The contact or deal it's logged on. */
  record: { kind: 'contact' | 'deal'; id: number; name: string };
};

export type Timeline = { items: Entry[]; next_cursor: string | null };

export type ActivityInput = {
  type: LoggedType;
  description: string;
  /** Left out, the server uses now. */
  happened_at?: string;
  follow_up_date: string | null;
};

const COLLECTION = { organization: 'organizations', contact: 'contacts', deal: 'deals' } as const;

/** A record's timeline, newest first, 50 at a time. */
export function useTimeline(kind: RecordKind, id: number) {
  const collection = COLLECTION[kind];
  return useInfiniteQuery({
    queryKey: [collection, id, 'timeline'],
    queryFn: ({ pageParam, signal }) =>
      api.get<Timeline>(`/${collection}/${id}/timeline`, { before: pageParam }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
  });
}

export function useLogActivity(record: { kind: 'contact' | 'deal'; id: number }) {
  return useMutation({
    mutationFn: (input: ActivityInput) =>
      api.post<Entry>('/activities', { ...input, [record.kind === 'contact' ? 'contact_id' : 'deal_id']: record.id }),
  });
}

export function useUpdateActivity() {
  return useMutation({
    mutationFn: ({ id, ...change }: Partial<ActivityInput> & { id: number; done?: boolean }) =>
      api.patch<Entry>(`/activities/${id}`, change),
  });
}
