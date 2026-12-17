import { ErrorState } from '@/components/EmptyState';
import { messageFor } from '@/lib/api';
import { fullDate } from '@/lib/format';
import { useDashboard } from './api';
import { DealsWonChart } from './DealsWonChart';
import { FollowUps } from './FollowUps';
import { Funnel } from './Funnel';
import { MainFigures } from './MainFigures';
import { RecentActivity } from './RecentActivity';
import { RevenueChart } from './RevenueChart';

/** The landing page (spec 2.4): the main figures and charts, with follow-ups and recent activity on the right. */
export function DashboardPage() {
  const query = useDashboard();
  const data = query.data;
  return (
    <>
      <div className="mb-5 flex items-baseline gap-4">
        <h1 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.015em]">Dashboard</h1>
        {data ? <p className="font-serif text-[21px] text-muted">{fullDate(data.today)}</p> : null}
      </div>
      {query.isPending ? <p className="py-10 text-center text-muted">Loading...</p> : null}
      {query.isError ? (
        <ErrorState className="panel" message={messageFor(query.error)} onRetry={() => void query.refetch()} />
      ) : null}
      {data ? (
        <div className="grid grid-cols-[minmax(0,1fr)_400px] items-start gap-5">
          <div className="grid gap-5">
            <MainFigures data={data} />
            <RevenueChart months={data.months} />
            <div className="grid grid-cols-[1fr_1.25fr] gap-5">
              <DealsWonChart months={data.months} winRate={data.win_rate} />
              <Funnel steps={data.funnel} />
            </div>
          </div>
          <aside
            aria-label="Follow-ups and recent activity"
            className="sticky top-[92px] rounded-panel bg-panel px-6 py-[22px]"
          >
            <FollowUps followUps={data.follow_ups} />
            <RecentActivity entries={data.recent_activity} />
          </aside>
        </div>
      ) : null}
    </>
  );
}
