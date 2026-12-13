import { ArrowDown } from 'lucide-react';
import { Fragment } from 'react';
import { count, money, percent } from '@/lib/format';
import { STAGE_INFO } from '@/lib/stages';
import type { Dashboard } from './api';

/**
 * The sales funnel for deals created in the last 12 months: one bar per stage from
 * New to Won, in the stage's color, with the share that reached each stage.
 */
export function Funnel({ steps }: { steps: Dashboard['funnel'] }) {
  const widest = Math.max(1, ...steps.map((s) => s.value));
  return (
    <section className="rounded-panel bg-panel px-6 py-[22px]" aria-labelledby="funnel-title">
      <div className="mb-3.5 flex items-baseline justify-between">
        <h2 id="funnel-title" className="text-[18px] font-semibold tracking-[-0.01em]">
          Sales funnel
        </h2>
        <p className="text-[13px] text-muted">Deals created in the last 12 months</p>
      </div>
      <ol>
        {steps.map((step, i) => (
          <Fragment key={step.stage}>
            {i > 0 && step.share !== null ? (
              <li aria-hidden="true" className="flex items-center gap-1.5 pt-1.5 pb-1 pl-0.5 text-[12px] text-muted">
                <ArrowDown className="size-3" />
                {percent(step.share)} reached {STAGE_INFO[step.stage].name}
              </li>
            ) : null}
            <li
              aria-label={
                `${STAGE_INFO[step.stage].name}: ${money(step.value)}, ${count(step.deals)} ${step.deals === 1 ? 'deal' : 'deals'}` +
                (i > 0 && step.share !== null ? `, ${percent(step.share)} of the stage before` : '')
              }
              className={i > 0 && step.share === null ? 'mt-3' : undefined}
            >
              <div className="mb-1.5 flex items-baseline gap-2.5">
                <span className="font-semibold">{STAGE_INFO[step.stage].name}</span>
                <span className="num ml-auto text-sm leading-[normal] font-semibold">{money(step.value)}</span>
                <span className="num min-w-16 text-right text-[13px] text-muted">
                  {count(step.deals)} {step.deals === 1 ? 'deal' : 'deals'}
                </span>
              </div>
              <div
                className="h-3.5 rounded-r-[4px]"
                style={{ width: `${(step.value / widest) * 100}%`, background: STAGE_INFO[step.stage].color }}
              />
            </li>
          </Fragment>
        ))}
      </ol>
    </section>
  );
}
