import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { ActivityType, Stage } from '@/lib/stages';

/** The contact or deal an activity is logged on. */
export type RecordRef = { kind: 'contact' | 'deal'; id: number; name: string };

export type FollowUp = {
  id: number;
  type: ActivityType;
  description: string | null;
  follow_up_date: string;
  happened_at: string;
  group: 'overdue' | 'today' | 'week';
  record: RecordRef;
};

export type RecentEntry = {
  id: number;
  type: ActivityType;
  description: string | null;
  from_stage: Stage | null;
  to_stage: Stage | null;
  happened_at: string;
  record: RecordRef;
};

/** Every dashboard figure (spec 1.4), as `GET /api/dashboard` returns them. */
export type Dashboard = {
  today: string;
  revenue: { this_month: number; this_month_deals: number; last_month: number; last_month_name: string };
  /** The last 12 months, oldest first, this month last. `month` is "2026-12". */
  months: { month: string; revenue: number; won: number }[];
  win_rate: { rate: number | null; won: number; lost: number };
  open_pipeline: { value: number; deals: number; late: number; expected: number };
  by_stage: { stage: Stage; value: number; deals: number }[];
  /** New to Won. `share` is the percentage of the stage before, by value. */
  funnel: { stage: Stage; value: number; deals: number; share: number | null }[];
  follow_ups: { overdue: FollowUp[]; upcoming: FollowUp[] };
  recent_activity: RecentEntry[];
};

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: ({ signal }) => api.get<Dashboard>('/dashboard', undefined, signal),
  });
}
