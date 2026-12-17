import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { UNREACHABLE } from '@/lib/api';
import { fakeApi } from '@/test/render';
import { App, STARTUP_WAIT_MS } from './App';
import { makeQueryClient } from './queryClient';

function renderApp() {
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <TooltipProvider>
        <App />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

const backendUp = () => fakeApi({ '/api/health': { status: 'ok' } }).fetch;
const backendDown = () => Promise.reject(new TypeError('Failed to fetch'));

afterEach(() => {
  vi.useRealTimers();
});

describe('App', () => {
  it('shows the app as soon as the backend answers', async () => {
    vi.stubGlobal('fetch', backendUp());
    renderApp();
    expect(await screen.findByRole('navigation', { name: 'Sections' })).toBeInTheDocument();
    expect(screen.queryByText('Starting Accountable')).not.toBeInTheDocument();
  });

  it("waits while the backend starts, says when it can't be reached, and tries again", async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', backendDown);
    renderApp();

    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(screen.getByText('Starting Accountable')).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(STARTUP_WAIT_MS));
    expect(screen.getByText(UNREACHABLE)).toBeInTheDocument();

    vi.stubGlobal('fetch', backendUp());
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument();
  });
});
