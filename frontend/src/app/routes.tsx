import { useState } from 'react';
import { Outlet, ScrollRestoration, type RouteObject } from 'react-router';
import { ContactPage } from '@/features/contacts/ContactPage';
import { ContactsPage } from '@/features/contacts/ContactsPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { DealForm } from '@/features/deals/DealForm';
import { DealPage } from '@/features/deals/DealPage';
import { DealsPage } from '@/features/deals/DealsPage';
import { OrganizationPage } from '@/features/organizations/OrganizationPage';
import { OrganizationsPage } from '@/features/organizations/OrganizationsPage';
import { PipelinePage } from '@/features/pipeline/PipelinePage';
import type { Stage } from '@/lib/stages';
import type { LayoutContext } from './newDeal';
import { TopBar } from './TopBar';

function Layout() {
  const [newDeal, setNewDeal] = useState<{ open: boolean; stage?: Stage }>({ open: false });
  const context: LayoutContext = { openNewDeal: (stage) => setNewDeal({ open: true, stage }) };
  return (
    <>
      <TopBar onNewDeal={() => context.openNewDeal()} />
      <main className="px-6 pt-7 pb-10">
        <Outlet context={context} />
      </main>
      <DealForm
        open={newDeal.open}
        onOpenChange={(open) => setNewDeal((d) => ({ ...d, open }))}
        stage={newDeal.stage}
      />
      <ScrollRestoration />
    </>
  );
}

/** Every page, inside the layout with the top bar and the New deal form. */
export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/organizations', element: <OrganizationsPage /> },
      { path: '/organizations/:id', element: <OrganizationPage /> },
      { path: '/contacts', element: <ContactsPage /> },
      { path: '/contacts/:id', element: <ContactPage /> },
      { path: '/deals', element: <DealsPage /> },
      { path: '/deals/:id', element: <DealPage /> },
      { path: '/pipeline', element: <PipelinePage /> },
    ],
  },
];
