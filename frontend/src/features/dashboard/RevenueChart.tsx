import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import { compactMoney, count, money, monthName } from '@/lib/format';
import type { Dashboard } from './api';
import { ChartTable, ChartTip, niceScale, NOTE, TICK } from './ChartTable';

const LINE = 'var(--color-sea-text)';
const WASH = 'var(--color-chart-wash)';
/** The ring round a point, and the middle of the hollow one: the panel's color in either mode. */
const RING = 'var(--color-panel)';

type Point = { label: string; month: string; revenue: number; won: number };

/**
 * Revenue won by month over the last 12 months: a 2px line with a light flat fill,
 * the highest month labelled, and this month as a hollow point labelled "so far".
 */
export function RevenueChart({ months }: { months: Dashboard['months'] }) {
  const data: Point[] = months.map((m) => ({ ...m, label: monthName(m.month) }));
  const last = data.length - 1;
  const highest = data.reduce((best, p, i) => (p.revenue > data[best].revenue ? i : best), 0);
  const showHighest = highest !== last && data[highest].revenue > 0;
  const scale = niceScale(Math.max(...data.map((p) => p.revenue)), 3);
  const summary =
    `Revenue won by month, last 12 months. ` +
    (showHighest ? `Highest: ${monthName(data[highest].month, true)}, ${money(data[highest].revenue)}. ` : '') +
    `${monthName(data[last].month, true)} so far: ${money(data[last].revenue)}.`;

  return (
    <section className="rounded-panel bg-panel px-6 py-[22px]" aria-labelledby="revenue-title">
      <div className="mb-3.5 flex items-baseline justify-between">
        <h2 id="revenue-title" className="text-[18px] font-semibold tracking-[-0.01em]">
          Revenue won by month
        </h2>
        <p className="text-[13px] text-muted">Last 12 months, by close date</p>
      </div>
      <p className="sr-only">{summary}</p>
      <AreaChart
        responsive
        style={{ width: '100%', height: 270 }}
        data={data}
        margin={{ top: 24, right: 20, bottom: 0, left: 0 }}
        title="Revenue won by month, as a line chart"
      >
        <CartesianGrid vertical={false} stroke="var(--color-grid)" />
        <XAxis dataKey="label" axisLine={false} tickLine={false} interval={0} tick={TICK} height={30} tickMargin={8} />
        <YAxis
          domain={[0, scale.top]}
          ticks={scale.ticks}
          tickFormatter={compactMoney}
          axisLine={false}
          tickLine={false}
          tick={TICK}
          width={52}
          tickMargin={10}
        />
        <Tooltip
          cursor={{ stroke: 'var(--color-chart-cursor)' }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const p = payload?.[0]?.payload as Point | undefined;
            if (!active || !p) return null;
            const thisMonth = p.month === data[last].month;
            return (
              <ChartTip figure={money(p.revenue)}>
                {monthName(p.month, true)}
                {thisMonth ? ' so far' : ''}, {count(p.won)} {p.won === 1 ? 'deal' : 'deals'}
              </ChartTip>
            );
          }}
        />
        <Area
          dataKey="revenue"
          type="linear"
          stroke={LINE}
          strokeWidth={2}
          fill={WASH}
          fillOpacity={1}
          isAnimationActive={false}
          activeDot={{ r: 4.5, fill: LINE, stroke: RING, strokeWidth: 2 }}
          dot={({ cx, cy, index }) =>
            index === last || (showHighest && index === highest) ? (
              <circle
                key={index}
                cx={cx}
                cy={cy}
                r={4.5}
                fill={index === last ? RING : LINE}
                stroke={index === last ? LINE : RING}
                strokeWidth={2}
              />
            ) : (
              <g key={index} />
            )
          }
          label={({ x, y, index }) => {
            if (index === last) {
              return (
                <text key={index} x={Number(x) + 4} y={Number(y) + 22} textAnchor="end" style={NOTE}>
                  {money(data[last].revenue)} so far
                </text>
              );
            }
            if (showHighest && index === highest) {
              return (
                <text key={index} x={x} y={Number(y) - 12} textAnchor="middle" style={NOTE}>
                  {money(data[highest].revenue)}
                </text>
              );
            }
            return <g key={index} />;
          }}
        />
      </AreaChart>
      <ChartTable
        caption="Revenue won by month"
        columns={['Month', 'Revenue won', 'Deals won']}
        rows={data.map((p) => [monthName(p.month, true), money(p.revenue), count(p.won)])}
      />
    </section>
  );
}
