import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogCancel, AlertDialogContent } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { api, messageFor } from '@/lib/api';
import { plural } from '@/lib/format';
import { TYPE_NAMES, type LoggedType } from '@/lib/stages';
import { useReturnFocus } from './FormDialog';

export type DeleteTarget =
  | { kind: 'organization'; id: number; name: string }
  | { kind: 'contact'; id: number; name: string }
  | { kind: 'deal'; id: number; name: string }
  | { kind: 'activity'; id: number; type: LoggedType };

export type DeleteImpact = {
  contacts?: number;
  deals?: number;
  activities?: number;
  stage_changes?: number;
};

const COLLECTION = {
  organization: 'organizations',
  contact: 'contacts',
  deal: 'deals',
  activity: 'activities',
} as const;
const NOUN = { organization: 'Organization', contact: 'Contact', deal: 'Deal', activity: 'Activity' } as const;

/** The dialog's question and what happens to the linked records (spec 1.3). */
export function deleteWording(target: DeleteTarget, impact?: DeleteImpact): { title: string; description?: string } {
  if (target.kind === 'activity') return { title: `Delete this ${target.type}?` };
  const title = `Delete ${target.name}?`;
  if (!impact) return { title };
  if (target.kind === 'organization') return { title, description: organizationImpact(impact) };
  if (target.kind === 'contact') return { title, description: contactImpact(target.name, impact) };
  return { title, description: dealImpact(impact) };
}

function organizationImpact(impact: DeleteImpact) {
  const contacts = impact.contacts ?? 0;
  const deals = impact.deals ?? 0;
  if (!contacts && !deals) return 'It has no contacts or deals.';
  const parts = [contacts ? plural(contacts, 'contact') : '', deals ? plural(deals, 'deal') : ''].filter(Boolean);
  const verb = contacts + deals === 1 ? 'stays' : 'stay';
  return `Its ${parts.join(' and ')} ${verb} in Accountable with no organization.`;
}

function contactImpact(name: string, impact: DeleteImpact) {
  const deals = impact.deals ?? 0;
  const activities = impact.activities ?? 0;
  const sentences = [];
  if (deals === 1) sentences.push(`The 1 deal where ${name} is the main contact stays, with no main contact.`);
  else if (deals)
    sentences.push(`The ${plural(deals, 'deal')} where ${name} is the main contact stay, with no main contact.`);
  if (activities === 1) sentences.push(`The 1 activity logged on ${name} is deleted.`);
  else if (activities)
    sentences.push(`The ${plural(activities, 'activity', 'activities')} logged on ${name} are deleted.`);
  return sentences.join(' ') || 'No deals or activities are linked to them.';
}

function dealImpact(impact: DeleteImpact) {
  const activities = impact.activities ?? 0;
  const stageChanges = impact.stage_changes ?? 0;
  if (!activities) return 'No activities are logged on this deal.';
  const including = stageChanges ? `, including its ${stageChanges === 1 ? 'stage change' : 'stage changes'}` : '';
  return activities === 1
    ? `The 1 activity logged on this deal is deleted${including}.`
    : `The ${plural(activities, 'activity', 'activities')} logged on this deal are deleted${including}.`;
}

/**
 * Asks before deleting, saying what happens to the linked records, with counts
 * it loads when it opens. Cancel has the focus; the main button names the action.
 */
export function DeleteDialog({
  target,
  open,
  onOpenChange,
  onDeleted,
}: {
  target: DeleteTarget | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const collection = target ? COLLECTION[target.kind] : null;
  const impact = useQuery({
    queryKey: [collection, target?.id, 'delete-impact'],
    queryFn: () => api.get<DeleteImpact>(`/${collection}/${target!.id}/delete-impact`),
    enabled: open && !!target && target.kind !== 'activity',
    staleTime: 0,
    gcTime: 0,
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/${collection}/${target!.id}`),
    meta: target ? { deleted: [COLLECTION[target.kind], target.id] as const } : undefined,
    onSuccess: () => {
      toast.success(`${target!.kind === 'activity' ? TYPE_NAMES[target!.type] : NOUN[target!.kind]} deleted`);
      onOpenChange(false);
      onDeleted?.();
    },
    onError: (error) => toast.error(messageFor(error)),
  });
  const returnFocus = useReturnFocus(open);

  if (!target) return null;
  const loading = target.kind !== 'activity' && !impact.data;
  const { title, description } = deleteWording(target, impact.data);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        title={title}
        description={
          loading ? (impact.isError ? messageFor(impact.error) : 'Checking the linked records...') : description
        }
        onCloseAutoFocus={returnFocus}
      >
        <AlertDialogCancel asChild>
          <Button variant="secondary">Cancel</Button>
        </AlertDialogCancel>
        <Button variant="danger" disabled={loading || remove.isPending} onClick={() => remove.mutate()}>
          Delete {target.kind === 'activity' ? target.type : target.kind}
        </Button>
      </AlertDialogContent>
    </AlertDialog>
  );
}
