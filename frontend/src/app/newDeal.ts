import { useOutletContext } from 'react-router';
import type { Stage } from '@/lib/stages';

/** What the app's layout hands to its pages. */
export type LayoutContext = { openNewDeal: (stage?: Stage) => void };

/** Opens the New deal form, as the top bar's button does, or at a stage, as a pipeline column's + does. */
export function useNewDeal() {
  return useOutletContext<LayoutContext>().openNewDeal;
}
