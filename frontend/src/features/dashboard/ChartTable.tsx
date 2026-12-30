import type { ReactNode } from 'react';

/** A chart's figures as a table that only screen readers reach (spec 2.6). */
export function ChartTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: string[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c} scope="col">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row[0]}>
            {row.map((cell, i) =>
              i === 0 ? (
                <th key={i} scope="row">
                  {cell}
                </th>
              ) : (
                <td key={i}>{cell}</td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Round axis steps: at most `maxTicks` steps from 0 to a round top. */
export function niceScale(max: number, maxTicks: number) {
  if (max <= 0) return { top: 1, ticks: [0, 1] };
  const raw = max / maxTicks;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((s) => s * magnitude).find((s) => s >= raw)!;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v);
  return { top, ticks };
}

/** Axis labels: 11px JetBrains Mono in muted ink. */
export const TICK = { fontFamily: 'JetBrains Mono, ui-monospace, monospace', fontSize: 11, fill: 'var(--color-muted)' };

/** The label beside a highlighted point or bar: 12px JetBrains Mono semibold in ink. */
export const NOTE = {
  fontFamily: 'JetBrains Mono, ui-monospace, monospace',
  fontSize: 12,
  fontWeight: 600,
  fill: 'var(--color-ink)',
};

/** The readout shown while hovering or focusing a month. */
export function ChartTip({ figure, children }: { figure: string; children: ReactNode }) {
  return (
    <div className="rounded-[8px] bg-inverse px-2.5 py-2 text-[12px] whitespace-nowrap text-on-inverse">
      <strong className="num block text-sm font-semibold text-on-inverse-strong">{figure}</strong>
      {children}
    </div>
  );
}
