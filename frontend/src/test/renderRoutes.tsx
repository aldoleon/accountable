import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/app/routes';
import { TooltipProvider } from '@/components/ui/tooltip';
import { testQueryClient } from './render';

/**
 * Renders the whole app at `route`, with the top bar and every page, so links and buttons
 * can move between them. It loads every page, so tests of one component use renderWithApp.
 */
export function renderRoutes(route: string) {
  const client = testQueryClient();
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  const result = render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <RouterProvider router={router} />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  return { ...result, client, router };
}
