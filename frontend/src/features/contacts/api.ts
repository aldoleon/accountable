import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import type { SortDir } from '@/components/DataTable';
import type { DealSummary } from '@/features/deals/api';
import { api, type Page } from '@/lib/api';
import type { Status } from '@/lib/stages';

export type Contact = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
  created_at: string;
  updated_at: string;
};

export type ContactDetail = Contact & { deals: DealSummary[] };

export type ContactInput = {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: Status;
};

export type StatusCounts = { all: number; lead: number; qualified: number; customer: number };
export type ContactListParams = { q: string; sort: string; dir: SortDir; page: number; status: '' | Status };

export function useContacts(params: ContactListParams) {
  return useQuery({
    queryKey: ['contacts', 'list', params],
    queryFn: ({ signal }) => api.get<Page<Contact, StatusCounts>>('/contacts', params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useContact(id: number) {
  return useQuery({
    queryKey: ['contacts', id],
    queryFn: ({ signal }) => api.get<ContactDetail>(`/contacts/${id}`, undefined, signal),
  });
}

/** Adds a contact, or with an id, saves changes to one. */
export function useSaveContact(id?: number) {
  return useMutation({
    mutationFn: (input: ContactInput) =>
      id ? api.patch<ContactDetail>(`/contacts/${id}`, input) : api.post<ContactDetail>('/contacts', input),
  });
}
