import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import type { SortDir } from '@/components/DataTable';
import { api, type Page } from '@/lib/api';
import type { Stage, Status } from '@/lib/stages';

/** A deal as the organization and contact pages list it. */
export type DealSummary = {
  id: number;
  name: string;
  stage: Stage;
  value: number;
  close_date: string;
  late: boolean;
  days_late: number;
};

export type Deal = DealSummary & {
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  probability: number;
  expected: number;
  created_at: string;
  updated_at: string;
};

export type DealDetail = Deal & {
  contact_status: Status | null;
  furthest_stage: Stage;
  position: number;
};

export type DealInput = {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string;
};

export type StageFilter = '' | 'open' | 'won' | 'lost';
export type StageCounts = { all: number; open: number; won: number; lost: number };
export type DealListParams = { q: string; sort: string; dir: SortDir; page: number; stage: StageFilter };

export function useDeals(params: DealListParams) {
  return useQuery({
    queryKey: ['deals', 'list', params],
    queryFn: ({ signal }) => api.get<Page<Deal, StageCounts>>('/deals', params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useDeal(id: number) {
  return useQuery({
    queryKey: ['deals', id],
    queryFn: ({ signal }) => api.get<DealDetail>(`/deals/${id}`, undefined, signal),
  });
}

/** Adds a deal, or with an id, saves changes to one. */
export function useSaveDeal(id?: number) {
  return useMutation({
    mutationFn: (input: DealInput) =>
      id ? api.patch<DealDetail>(`/deals/${id}`, input) : api.post<DealDetail>('/deals', input),
  });
}
