/** Records as the API returns them, shared by the page tests. */
import type { Entry, Timeline } from '@/features/activities/api';
import type { ContactDetail } from '@/features/contacts/api';
import type { DealDetail, DealSummary } from '@/features/deals/api';
import type { OrganizationDetail } from '@/features/organizations/api';

const created = { created_at: '2026-11-01T10:00:00Z', updated_at: '2026-11-01T10:00:00Z' };

export const dealSummary: DealSummary = {
  id: 1,
  name: 'Fleet tracking rollout',
  stage: 'proposal',
  value: 48_000,
  close_date: '2026-12-01',
  late: true,
  days_late: 15,
};

export const deal: DealDetail = {
  ...dealSummary,
  ...created,
  probability: 50,
  expected: 24_000,
  organization_id: 3,
  organization_name: 'Northwind Supply',
  contact_id: 7,
  contact_name: 'Maria Chen',
  contact_status: 'customer',
  furthest_stage: 'proposal',
  position: 0,
};

export const contact: ContactDetail = {
  ...created,
  id: 7,
  name: 'Maria Chen',
  email: 'maria@northwind.com',
  phone: '555-0142',
  job_title: 'Buyer',
  organization_id: 3,
  organization_name: 'Northwind Supply',
  status: 'customer',
  deals: [dealSummary],
};

export const organization: OrganizationDetail = {
  ...created,
  id: 3,
  name: 'Northwind Supply',
  website: 'https://northwindsupply.com/',
  industry: 'Logistics',
  notes: 'Orders every quarter.',
  contact_count: 1,
  open_deal_count: 1,
  open_value: 48_000,
  contacts: [{ id: 7, name: 'Maria Chen', job_title: 'Buyer', email: 'maria@northwind.com', status: 'customer' }],
  deals: [dealSummary],
};

const onDeal = { kind: 'deal', id: 1, name: 'Fleet tracking rollout' } as const;

export const callEntry: Entry = {
  id: 21,
  type: 'call',
  description: 'Talked through the rollout dates',
  from_stage: null,
  to_stage: null,
  happened_at: '2026-12-10T15:00:00Z',
  follow_up_date: '2026-12-20',
  done: false,
  record: onDeal,
};

export const stageChangeEntry: Entry = {
  id: 20,
  type: 'stage_change',
  description: null,
  from_stage: 'qualified',
  to_stage: 'proposal',
  happened_at: '2026-12-01T09:00:00Z',
  follow_up_date: null,
  done: false,
  record: onDeal,
};

export const timeline: Timeline = { items: [callEntry, stageChangeEntry], next_cursor: null };
export const emptyTimeline: Timeline = { items: [], next_cursor: null };
