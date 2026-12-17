import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Field, fieldAria, FormButtons, FormDialog, showSaveError } from '@/components/FormDialog';
import { RecordPicker, type PickedRecord } from '@/components/RecordPicker';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { STATUS_NAMES, STATUSES, type Status } from '@/lib/stages';
import { useSaveContact, type Contact, type ContactDetail } from './api';

const tooLong = (n: number) => `Use ${n} characters or fewer`;
export const EMAIL_MESSAGE = 'Enter an email address like name@company.com';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(200, tooLong(200)),
  email: z
    .string()
    .trim()
    .max(320, tooLong(320))
    .refine((email) => !email || /^[^@\s]+@[^@\s]+\.[^@\s.]+$/.test(email), EMAIL_MESSAGE),
  phone: z.string().trim().max(50, tooLong(50)),
  job_title: z.string().trim().max(200, tooLong(200)),
  organization: z.custom<PickedRecord | null>(),
  status: z.enum(STATUSES, { message: 'Pick Lead, Qualified or Customer' }),
});
type Values = z.infer<typeof schema>;
const FIELDS = ['name', 'email', 'phone', 'job_title', 'organization', 'status'] as const;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The contact to edit. Left out, the form adds a new one. */
  contact?: Contact;
  /** A new contact's status: the one the table is filtered by, or Lead. */
  status?: Status;
  onSaved?: (contact: ContactDetail) => void;
};

export function ContactForm({ open, onOpenChange, contact, status, onSaved }: Props) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={contact ? 'Edit contact' : 'New contact'}>
      <ContactFields
        contact={contact}
        status={status}
        onSaved={(saved) => {
          onOpenChange(false);
          onSaved?.(saved);
        }}
      />
    </FormDialog>
  );
}

/** The form's starting values: the contact's own, or empty with the given status. */
function startingValues(contact?: Contact, status?: Status): Values {
  return {
    name: contact?.name ?? '',
    email: contact?.email ?? '',
    phone: contact?.phone ?? '',
    job_title: contact?.job_title ?? '',
    organization:
      contact?.organization_id && contact.organization_name
        ? { id: contact.organization_id, name: contact.organization_name }
        : null,
    status: contact?.status ?? status ?? 'lead',
  };
}

function ContactFields({
  contact,
  status,
  onSaved,
}: {
  contact?: Contact;
  status?: Status;
  onSaved: (c: ContactDetail) => void;
}) {
  const save = useSaveContact(contact?.id);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: startingValues(contact, status),
  });
  const errors = form.formState.errors;

  const submit = form.handleSubmit((values) =>
    save.mutate(
      {
        name: values.name,
        email: values.email || null,
        phone: values.phone || null,
        job_title: values.job_title || null,
        organization_id: values.organization?.id ?? null,
        status: values.status,
      },
      {
        onSuccess: (saved) => {
          toast.success('Contact saved');
          onSaved(saved);
        },
        onError: (error) =>
          showSaveError(error, [...FIELDS, 'organization_id'] as const, (field, e) =>
            form.setError(field === 'organization_id' ? 'organization' : field, e),
          ),
      },
    ),
  );

  return (
    <form noValidate onSubmit={submit}>
      <div className="grid gap-4">
        <Field id="contact-name" label="Name" required error={errors.name?.message}>
          <Input {...fieldAria('contact-name', errors.name?.message)} autoComplete="off" {...form.register('name')} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field id="contact-email" label="Email" error={errors.email?.message}>
            <Input
              type="email"
              {...fieldAria('contact-email', errors.email?.message)}
              autoComplete="off"
              {...form.register('email')}
            />
          </Field>
          <Field id="contact-phone" label="Phone" error={errors.phone?.message}>
            <Input
              type="tel"
              {...fieldAria('contact-phone', errors.phone?.message)}
              autoComplete="off"
              {...form.register('phone')}
            />
          </Field>
        </div>
        <Field id="contact-job-title" label="Job title" error={errors.job_title?.message}>
          <Input
            {...fieldAria('contact-job-title', errors.job_title?.message)}
            autoComplete="off"
            {...form.register('job_title')}
          />
        </Field>
        <div className="grid grid-cols-[minmax(0,1fr)_180px] gap-4">
          <Field id="contact-organization" label="Organization" error={errors.organization?.message}>
            <Controller
              control={form.control}
              name="organization"
              render={({ field }) => (
                <RecordPicker
                  id="contact-organization"
                  kind="organizations"
                  value={field.value}
                  onChange={field.onChange}
                  noneLabel="No organization"
                  invalid={!!errors.organization}
                  describedBy={errors.organization ? 'contact-organization-error' : undefined}
                />
              )}
            />
          </Field>
          <Field id="contact-status" label="Status" required error={errors.status?.message}>
            <NativeSelect {...fieldAria('contact-status', errors.status?.message)} {...form.register('status')}>
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {STATUS_NAMES[value]}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
      </div>
      <FormButtons saveLabel="Save contact" saving={save.isPending} />
    </form>
  );
}
