import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { StatusChip } from '@/components/Badges';
import { DeleteDialog } from '@/components/DeleteDialog';
import { BackLink, Fact, RecordColumns, RecordHeader, RecordProblem, SidePanel } from '@/components/RecordLayout';
import { Button } from '@/components/ui/button';
import { Timeline } from '@/features/activities/Timeline';
import { DealList } from '@/features/deals/DealList';
import { money } from '@/lib/format';
import { useOrganization } from './api';
import { OrganizationForm } from './OrganizationForm';
import { siteName } from './OrganizationsPage';

export function OrganizationPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const organization = useOrganization(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (organization.isPending) return <p className="py-10 text-center text-muted">Loading...</p>;
  if (organization.isError)
    return (
      <RecordProblem
        error={organization.error}
        what="Organization"
        back="/organizations"
        backLabel="Organizations"
        onRetry={() => void organization.refetch()}
      />
    );
  const org = organization.data;

  return (
    <>
      <BackLink to="/organizations">Organizations</BackLink>
      <RecordHeader
        title={org.name}
        actions={
          <>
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
            <Fact label="Website">
              {org.website ? (
                <a href={org.website} target="_blank" rel="noreferrer" className="text-link hover:underline">
                  {siteName(org.website)}
                </a>
              ) : null}
            </Fact>
            <Fact label="Industry">{org.industry}</Fact>
            <Fact label="Open deals">
              <span className="num">{org.open_deal_count}</span>
            </Fact>
            <Fact label="Open value">
              <span className="num">{money(org.open_value)}</span>
            </Fact>
          </>
        }
      />
      <RecordColumns
        main={<Timeline kind="organization" id={org.id} />}
        side={
          <>
            {org.notes ? (
              <SidePanel title="Notes">
                <p className="break-words whitespace-pre-line">{org.notes}</p>
              </SidePanel>
            ) : null}
            <SidePanel title="Contacts" count={org.contacts.length}>
              {org.contacts.length === 0 ? (
                <p className="text-muted">No contacts yet</p>
              ) : (
                <ul className="-mx-2">
                  {org.contacts.map((contact) => (
                    <li
                      key={contact.id}
                      className="flex items-center justify-between gap-3 rounded-[10px] px-2 py-2.5 even:bg-soft"
                    >
                      <div className="min-w-0">
                        <Link to={`/contacts/${contact.id}`} className="font-semibold text-link hover:underline">
                          {contact.name}
                        </Link>
                        {contact.job_title ? (
                          <p className="truncate text-[13px] text-muted">{contact.job_title}</p>
                        ) : null}
                      </div>
                      <StatusChip status={contact.status} />
                    </li>
                  ))}
                </ul>
              )}
            </SidePanel>
            <SidePanel title="Deals" count={org.deals.length}>
              <DealList deals={org.deals} empty="No deals yet" />
            </SidePanel>
          </>
        }
      />
      <OrganizationForm open={editing} onOpenChange={setEditing} organization={org} />
      <DeleteDialog
        target={{ kind: 'organization', id: org.id, name: org.name }}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => navigate('/organizations')}
      />
    </>
  );
}
