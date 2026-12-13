import { useEffect, useState } from 'react';
import { createBrowserRouter, Outlet, ScrollRestoration, useOutletContext } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { Button } from '@/components/ui/button';
import { ContactPage } from '@/features/contacts/ContactPage';
import { ContactsPage } from '@/features/contacts/ContactsPage';
import { DealForm } from '@/features/deals/DealForm';
import { DealPage } from '@/features/deals/DealPage';
import { DealsPage } from '@/features/deals/DealsPage';
import { OrganizationPage } from '@/features/organizations/OrganizationPage';
import { OrganizationsPage } from '@/features/organizations/OrganizationsPage';
import { UNREACHABLE } from '@/lib/api';
import type { Stage } from '@/lib/stages';
import { TopBar } from './TopBar';

/** How long to keep trying while the backend starts, before saying it can't be reached. */
export const STARTUP_WAIT_MS = 15_000;

type Backend = 'checking' | 'starting' | 'ready' | 'unreachable';

/**
 * Waits for the backend. On the first run the browser can open before Python has
 * set up the database, so this retries for 15 seconds before giving up.
 */
function useBackend() {
  const [state, setState] = useState<Backend>('checking');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const until = Date.now() + STARTUP_WAIT_MS;
    // Only show "Starting Accountable" if the answer takes a moment.
    const slow = setTimeout(() => !cancelled && setState((s) => (s === 'checking' ? 'starting' : s)), 400);
    (async () => {
      while (!cancelled) {
        try {
          const response = await fetch('/api/health');
          if (response.ok) {
            if (!cancelled) setState('ready');
            return;
          }
        } catch {
          // Not up yet.
        }
        if (Date.now() >= until) {
          if (!cancelled) setState('unreachable');
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    })();
    return () => {
      cancelled = true;
      clearTimeout(slow);
    };
  }, [attempt]);

  return {
    state,
    retry: () => {
      setState('starting');
      setAttempt((n) => n + 1);
    },
  };
}

function StartScreen({ state, onRetry }: { state: Backend; onRetry: () => void }) {
  if (state === 'checking') return null;
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="panel w-full max-w-md text-center" role="status" aria-live="polite">
        <div className="mb-5 flex items-center justify-center gap-2.5 text-[17px] font-bold">
          <span aria-hidden="true" className="grid size-7 place-items-center rounded-lg bg-sea text-[15px]">
            A
          </span>
          Accountable
        </div>
        {state === 'starting' ? (
          <>
            <p className="font-serif text-[26px]">Starting Accountable</p>
            <p className="mt-1.5 text-muted">This takes a few seconds, a little longer the first time.</p>
            <div aria-hidden="true" className="mx-auto mt-5 h-1.5 w-40 overflow-hidden rounded-full bg-page">
              <div className="h-full w-1/3 animate-[slide_1.2s_ease-in-out_infinite] rounded-full bg-sea" />
            </div>
          </>
        ) : (
          <>
            <p className="text-ink">{UNREACHABLE}</p>
            <Button className="mt-5" onClick={onRetry}>
              Try again
            </Button>
          </>
        )}
      </div>
    </main>
  );
}

type LayoutContext = { openNewDeal: (stage?: Stage) => void };

/** Opens the New deal form, as the top bar's button does, or at a stage, as a pipeline column's + does. */
export function useNewDeal() {
  return useOutletContext<LayoutContext>().openNewDeal;
}

function Layout() {
  const [newDeal, setNewDeal] = useState<{ open: boolean; stage?: Stage }>({ open: false });
  const context: LayoutContext = { openNewDeal: (stage) => setNewDeal({ open: true, stage }) };
  return (
    <>
      <TopBar onNewDeal={() => context.openNewDeal()} />
      <main className="px-6 pt-7 pb-10">
        <Outlet context={context} />
      </main>
      <DealForm open={newDeal.open} onOpenChange={(open) => setNewDeal((d) => ({ ...d, open }))} stage={newDeal.stage} />
      <ScrollRestoration />
    </>
  );
}

function Title({ children }: { children: string }) {
  return <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.015em]">{children}</h1>;
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Title>Dashboard</Title> },
      { path: '/organizations', element: <OrganizationsPage /> },
      { path: '/organizations/:id', element: <OrganizationPage /> },
      { path: '/contacts', element: <ContactsPage /> },
      { path: '/contacts/:id', element: <ContactPage /> },
      { path: '/deals', element: <DealsPage /> },
      { path: '/deals/:id', element: <DealPage /> },
      { path: '/pipeline', element: <Title>Pipeline</Title> },
    ],
  },
]);

export function App() {
  const backend = useBackend();
  if (backend.state !== 'ready') return <StartScreen state={backend.state} onRetry={backend.retry} />;
  return <RouterProvider router={router} />;
}
