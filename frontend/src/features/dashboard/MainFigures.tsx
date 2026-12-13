import type { ReactNode } from 'react';
import { StageDot } from '@/components/Badges';
import { compactMoney, money, plural } from '@/lib/format';
import { STAGE_INFO } from '@/lib/stages';
import type { Dashboard } from './api';

function Figure({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className="num mt-2 mb-1 text-[34px] leading-[normal] font-semibold tracking-[-0.03em]">{value}</p>
      <p className="text-[13px] text-muted">{children}</p>
    </div>
  );
}

/** The three main figures, and the open pipeline split by stage in one bar. */
export function MainFigures({ data }: { data: Dashboard }) {
  const { revenue, open_pipeline: open } = data;
  const parts = data.by_stage.filter((s) => s.value > 0);
  return (
    <section className="rounded-panel bg-panel px-6 py-[22px]" aria-label="Main figures">
      <div className="grid grid-cols-3 gap-6">
        <Figure label="Revenue won this month" value={money(revenue.this_month)}>
          {plural(revenue.this_month_deals, 'deal')} so far. {revenue.last_month_name}: {money(revenue.last_month)}
        </Figure>
        <Figure label="Open pipeline" value={money(open.value)}>
          {plural(open.deals, 'open deal')}
          {open.late > 0 ? (
            <>
              , <span className="text-raspberry-text">{open.late} late</span>
            </>
          ) : null}
        </Figure>
        <Figure label="Expected revenue" value={money(open.expected)}>
          Open deals, weighted by probability
        </Figure>
      </div>

      <div className="mt-6">
        <div className="mb-2.5 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">Open pipeline by stage</h2>
          <span className="text-[13px] text-muted">Value of open deals</span>
        </div>
        {parts.length ? (
          <div
            role="img"
            aria-label={`Open pipeline by stage: ${data.by_stage.map((s) => `${STAGE_INFO[s.stage].name} ${money(s.value)}`).join(', ')}`}
            className="flex h-7 gap-0.5"
          >
            {parts.map((s) => (
              <span
                key={s.stage}
                title={`${STAGE_INFO[s.stage].name}: ${money(s.value)}`}
                className="num flex min-w-0 items-center overflow-hidden rounded-[4px] pl-2 text-[12px] font-semibold whitespace-nowrap"
                style={{ flex: s.value, background: STAGE_INFO[s.stage].fill, color: STAGE_INFO[s.stage].onFill }}
              >
                {compactMoney(s.value)}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-muted">No open deals.</p>
        )}
        <div aria-hidden="true" className="mt-2.5 flex gap-[18px] text-[13px] text-muted">
          {data.by_stage.map((s) => (
            <span key={s.stage} className="inline-flex items-center gap-1.5">
              <StageDot stage={s.stage} />
              {STAGE_INFO[s.stage].name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
