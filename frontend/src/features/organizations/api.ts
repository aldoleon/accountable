import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import type { SortDir } from '@/components/DataTable';
import type { DealSummary } from '@/features/deals/api';
import { api, type Page } from '@/lib/api';
import type { Status } from '@/lib/stages';

export type Organization = {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_value: number;
  created_at: string;
  updated_at: string;
};

export type OrganizationDetail = Organization & {
  contacts: { id: number; name: string; job_title: string | null; email: string | null; status: Status }[];
  deals: DealSummary[];
};

export type OrganizationInput = {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
};

export type ListParams = { q: string; sort: string; dir: SortDir; page: number };

export function useOrganizations(params: ListParams) {
  return useQuery({
    queryKey: ['organizations', 'list', params],
    queryFn: ({ signal }) => api.get<Page<Organization>>('/organizations', params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: ['organizations', id],
    queryFn: ({ signal }) => api.get<OrganizationDetail>(`/organizations/${id}`, undefined, signal),
  });
}

/** The industries already in use, to suggest in the form. */
export function useIndustries(enabled: boolean) {
  return useQuery({
    queryKey: ['organizations', 'industries'],
    queryFn: ({ signal }) => api.get<string[]>('/organizations/industries', undefined, signal),
    enabled,
  });
}

/** Adds an organization, or with an id, saves changes to one. */
export function useSaveOrganization(id?: number) {
  return useMutation({
    mutationFn: (input: OrganizationInput) =>
      id
        ? api.patch<OrganizationDetail>(`/organizations/${id}`, input)
        : api.post<OrganizationDetail>('/organizations', input),
  });
}
