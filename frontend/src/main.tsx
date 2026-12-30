import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/instrument-sans/700.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import './index.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner';
import { App } from '@/app/App';
import { makeQueryClient } from '@/app/queryClient';
import { TooltipProvider } from '@/components/ui/tooltip';

const queryClient = makeQueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={300}>
        <App />
      </TooltipProvider>
      <Toaster
        position="bottom-center"
        duration={4000}
        toastOptions={{
          unstyled: true,
          classNames: {
            // The error colors go on Sonner's data-type, not its `error` class: Tailwind orders two
            // background classes by name, so `bg-inverse` would win over `bg-alert-fill`.
            toast:
              'flex items-center gap-3 rounded-[12px] bg-inverse px-4 py-3 text-sm text-on-inverse-strong shadow-(--shadow-pop) w-[356px] data-[type=error]:bg-alert-fill data-[type=error]:text-white',
            icon: 'shrink-0',
          },
        }}
      />
    </QueryClientProvider>
  </StrictMode>,
);
