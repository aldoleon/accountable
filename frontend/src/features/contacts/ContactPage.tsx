import { MessageSquarePlus, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { StatusChip } from '@/components/Badges';
import { DeleteDialog } from '@/components/DeleteDialog';
import { BackLink, Fact, RecordColumns, RecordHeader, RecordProblem, SidePanel } from '@/components/RecordLayout';
import { Button } from '@/components/ui/button';
import { COMPOSER_ID } from '@/features/activities/ActivityComposer';
import { Timeline } from '@/features/activities/Timeline';
import { DealList } from '@/features/deals/DealList';
import { useContact } from './api';
import { ContactForm } from './ContactForm';

/** Jumps to the timeline's form for a new activity. */
export function focusComposer() {
  const field = document.getElementById(COMPOSER_ID);
  field?.scrollIntoView({ block: 'center' });
  field?.focus();
}

export function ContactPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const query = useContact(id);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (query.isPending) return <p className="py-10 text-center text-muted">Loading...</p>;
  if (query.isError)
    return (
      <RecordProblem
        error={query.error}
        what="Contact"
        back="/contacts"
        backLabel="Contacts"
        onRetry={() => void query.refetch()}
      />
    );
  const contact = query.data;

  return (
    <>
      <BackLink to="/contacts">Contacts</BackLink>
      <RecordHeader
        title={contact.name}
        badge={<StatusChip status={contact.status} />}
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
            <Fact label="Email">
              {contact.email ? (
                <a href={`mailto:${contact.email}`} className="text-link hover:underline">
                  {contact.email}
                </a>
              ) : null}
            </Fact>
            <Fact label="Phone">{contact.phone}</Fact>
            <Fact label="Job title">{contact.job_title}</Fact>
            <Fact label="Organization">
              {contact.organization_id ? (
                <Link to={`/organizations/${contact.organization_id}`} className="text-link hover:underline">
                  {contact.organization_name}
                </Link>
              ) : null}
            </Fact>
          </>
        }
      />
      <RecordColumns
        main={<Timeline kind="contact" id={contact.id} />}
        side={
          <SidePanel title="Deals" count={contact.deals.length}>
            <DealList deals={contact.deals} empty="Not the main contact on any deal" />
          </SidePanel>
        }
      />
      <ContactForm open={editing} onOpenChange={setEditing} contact={contact} />
      <DeleteDialog
        target={{ kind: 'contact', id: contact.id, name: contact.name }}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={() => navigate('/contacts')}
      />
    </>
  );
}
