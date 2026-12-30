import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import { count, monthName, percent } from '@/lib/format';
import type { Dashboard } from './api';
import { ChartTable, ChartTip, niceScale, NOTE, TICK } from './ChartTable';

type Point = { label: string; month: string; won: number };

/** Deals won by month over the last 12 months, with this month labelled, and the win rate under it. */
export function DealsWonChart({ months, winRate }: { months: Dashboard['months']; winRate: Dashboard['win_rate'] }) {
  const data: Point[] = months.map((m) => ({ month: m.month, won: m.won, label: monthName(m.month) }));
  const last = data.length - 1;
  const scale = niceScale(Math.max(...data.map((p) => p.won)), 3);
  const rate = winRate.rate === null ? 'None yet' : percent(winRate.rate);
  const summary =
    `Deals won by month, last 12 months: ${count(winRate.won)} won and ${count(winRate.lost)} lost, ` +
    `a win rate of ${rate}. ${monthName(data[last].month, true)} so far: ${count(data[last].won)}.`;

  return (
    <section className="rounded-panel bg-panel px-6 py-[22px]" aria-labelledby="won-title">
      <div className="mb-3.5 flex items-baseline justify-between">
        <h2 id="won-title" className="text-[18px] font-semibold tracking-[-0.01em]">
          Deals won by month
        </h2>
        <p className="text-[13px] text-muted">Last 12 months</p>
      </div>
      <p className="sr-only">{summary}</p>
      <BarChart
        responsive
        style={{ width: '100%', height: 210 }}
        data={data}
        margin={{ top: 24, right: 4, bottom: 0, left: 0 }}
        barCategoryGap="19%"
        title="Deals won by month, as a bar chart"
      >
        <CartesianGrid vertical={false} stroke="var(--color-grid)" />
        <XAxis dataKey="label" axisLine={false} tickLine={false} interval={0} tick={TICK} height={30} tickMargin={8} />
        <YAxis
          domain={[0, scale.top]}
          ticks={scale.ticks}
          allowDecimals={false}
          axisLine={false}
          tickLine={false}
          tick={TICK}
          width={32}
          tickMargin={8}
        />
        <Tooltip
          cursor={false}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const p = payload?.[0]?.payload as Point | undefined;
            if (!active || !p) return null;
            return (
              <ChartTip figure={`${count(p.won)} ${p.won === 1 ? 'deal' : 'deals'}`}>
                {monthName(p.month, true)}
                {p.month === data[last].month ? ' so far' : ''}
              </ChartTip>
            );
          }}
        />
        <Bar
          dataKey="won"
          fill="var(--color-sea)"
          maxBarSize={24}
          radius={[4, 4, 0, 0]}
          isAnimationActive={false}
          activeBar={{ fillOpacity: 0.75 }}
          label={({ x, y, width, index }) =>
            index === last ? (
              <text key={index} x={Number(x) + Number(width) / 2} y={Number(y) - 8} textAnchor="middle" style={NOTE}>
                {count(data[last].won)}
              </text>
            ) : (
              <g key={index} />
            )
          }
        />
      </BarChart>
      <div className="mt-3 flex gap-6 text-[13px] text-muted">
        <div>
          <b className="num block text-[18px] leading-[normal] font-semibold text-ink">{rate}</b>Win rate
        </div>
        <div>
          <b className="num block text-[18px] leading-[normal] font-semibold text-ink">{count(winRate.won)}</b>Won
        </div>
        <div>
          <b className="num block text-[18px] leading-[normal] font-semibold text-ink">{count(winRate.lost)}</b>Lost
        </div>
      </div>
      <ChartTable
        caption="Deals won by month"
        columns={['Month', 'Deals won']}
        rows={data.map((p) => [monthName(p.month, true), count(p.won)])}
      />
    </section>
  );
}
