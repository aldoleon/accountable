import { Plus } from 'lucide-react';
import { NavLink } from 'react-router';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './ThemeToggle';

const SECTIONS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/organizations', label: 'Organizations', end: false },
  { to: '/contacts', label: 'Contacts', end: false },
  { to: '/deals', label: 'Deals', end: false },
  { to: '/pipeline', label: 'Pipeline', end: false },
];

export function TopBar({ onNewDeal }: { onNewDeal?: () => void }) {
  return (
    <header className="sticky top-3 z-20 mx-6 mt-3 flex items-center gap-7 rounded-[16px] bg-panel py-2.5 pr-3 pl-[18px] shadow-(--shadow-bar)">
      <NavLink
        to="/"
        className="flex items-center gap-2.5 text-[17px] font-bold tracking-[-0.01em] text-ink hover:no-underline"
      >
        <span
          aria-hidden="true"
          className="grid size-7 place-items-center rounded-lg bg-sea text-[15px] text-on-bright"
        >
          A
        </span>
        Accountable
      </NavLink>
      <nav aria-label="Sections" className="flex gap-1">
        {SECTIONS.map((s) => (
          <NavLink
            key={s.to}
            to={s.to}
            end={s.end}
            className={({ isActive }) =>
              cn(
                'rounded-full px-3.5 py-2 font-medium text-ink hover:no-underline',
                isActive ? 'bg-selected text-on-selected' : 'hover:bg-page',
              )
            }
          >
            {s.label}
          </NavLink>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle />
        <button
          type="button"
          onClick={onNewDeal}
          className="inline-flex items-center gap-2 rounded-control bg-sea px-4 py-[9px] font-semibold text-on-bright hover:bg-sea-hover"
        >
          <Plus aria-hidden="true" className="size-4" />
          New deal
        </button>
      </div>
    </header>
  );
}
