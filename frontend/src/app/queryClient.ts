import { MutationCache, QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api';

/**
 * After any change, refetch whatever is on screen. The data is local, so this is
 * quick, and nobody has to keep a list of which screens show which records.
 * A deleted record's own queries are left alone, so its page doesn't ask for it again.
 */
export function makeQueryClient() {
  const client: QueryClient = new QueryClient({
    mutationCache: new MutationCache({
      onSuccess: (_data, _variables, _context, mutation) => {
        if (mutation.meta?.refresh === false) return;
        const deleted = mutation.meta?.deleted;
        // Returned, so the change stays pending until the screen shows it.
        return client.invalidateQueries({
          predicate: (query) => !deleted || !(query.queryKey[0] === deleted[0] && query.queryKey[1] === deleted[1]),
        });
      },
    }),
    defaultOptions: {
      queries: {
        // Don't retry a record that isn't there or a request the server refused.
        retry: (failures, error) =>
          !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failures < 2,
        refetchOnWindowFocus: true,
      },
    },
  });
  return client;
}
