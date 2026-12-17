import { MessageSquarePlus, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { LateTag, StageLabel, StatusChip } from '@/components/Badges';
import { DeleteDialog } from '@/components/DeleteDialog';
import { BackLink, Fact, RecordColumns, RecordHeader, RecordProblem } from '@/components/RecordLayout';
import { Button } from '@/components/ui/button';
import { Timeline } from '@/features/activities/Timeline';
import { focusComposer } from '@/features/contacts/ContactPage';
import { longDate, money, percent } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDeal } from './api';
import { DealForm } from './DealForm';

export function DealPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const query = useDeal(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (query.isPending) return <p className="py-10 text-center text-muted">Loading...</p>;
  if (query.isError)
    return (
      <RecordProblem
        error={query.error}
        what="Deal"
        back="/deals"
        backLabel="Deals"
        onRetry={() => void query.refetch()}
      />
    );
  const deal = query.data;

  return (
    <>
      <BackLink to="/deals">Deals</BackLink>
      <RecordHeader
        title={deal.name}
        actions={
          <>
            <Button onClick={focusComposer}>
              <MessageSquarePlus aria-hidden="true" />
              Log activity
            </Button>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil aria-hidden="true" />
              Edit
            </Button>
            <Button variant="secondary" onClick={() => setDeleting(true)}>
              <Trash2 aria-hidden="true" />
              Delete
            </Button>
          </>
        }
        facts={
          <>
            <Fact label="Stage">
              <StageLabel stage={deal.stage} />
            </Fact>
            <Fact label="Value">
              <span className="num">{money(deal.value)}</span>
            </Fact>
            <Fact label="Probability">
              <span className="num">{percent(deal.probability)}</span>
            </Fact>
            <Fact label="Expected revenue">
              <span className="num">{money(deal.expected)}</span>
            </Fact>
            <Fact label="Close date">
              <span className="flex items-center gap-2">
                <span className={cn('num', deal.late && 'text-raspberry-text')}>{longDate(deal.close_date)}</span>
                {deal.late ? <LateTag days={deal.days_late} /> : null}
              </span>
            </Fact>
            <Fact label="Organization">
              {deal.organization_id ? (
                <Link to={`/organizations/${deal.organization_id}`} className="text-link hover:underline">
                  {deal.organization_name}
                </Link>
              ) : null}
            </Fact>
            <Fact label="Main contact">
              {deal.contact_id ? (
                <span className="flex items-center gap-2">
                  <Link to={`/contacts/${deal.contact_id}`} className="text-link hover:underline">
                    {deal.contact_name}
                  </Link>
                  {deal.contact_status ? <StatusChip status={deal.contact_status} /> : null}
                </span>
              ) : null}
            </Fact>
          </>
        }
      />
      <RecordColumns main={<Timeline kind="deal" id={deal.id} />} />
      <DealForm open={editing} onOpenChange={setEditing} deal={deal} />
      <DeleteDialog
        target={{ kind: 'deal', id: deal.id, name: deal.name }}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => navigate('/deals')}
      />
    </>
  );
}
