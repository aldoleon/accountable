import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Field, fieldAria, FormButtons, FormDialog, showSaveError } from '@/components/FormDialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useIndustries, useSaveOrganization, type Organization, type OrganizationDetail } from './api';

const tooLong = (n: number) => `Use ${n.toLocaleString('en-US')} characters or fewer`;

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(200, tooLong(200)),
  website: z.string().trim().max(500, tooLong(500)),
  industry: z.string().trim().max(100, tooLong(100)),
  notes: z.string().trim().max(5000, tooLong(5000)),
});
type Values = z.infer<typeof schema>;
const FIELDS = ['name', 'website', 'industry', 'notes'] as const;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The organization to edit. Left out, the form adds a new one. */
  organization?: Organization;
  onSaved?: (organization: OrganizationDetail) => void;
};

export function OrganizationForm({ open, onOpenChange, organization, onSaved }: Props) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={organization ? 'Edit organization' : 'New organization'}>
      <OrganizationFields
        organization={organization}
        onSaved={(saved) => {
          onOpenChange(false);
          onSaved?.(saved);
        }}
      />
    </FormDialog>
  );
}

/** The form's starting values: the organization's own, or empty. */
function startingValues(organization?: Organization): Values {
  return {
    name: organization?.name ?? '',
    website: organization?.website ?? '',
    industry: organization?.industry ?? '',
    notes: organization?.notes ?? '',
  };
}

function OrganizationFields({
  organization,
  onSaved,
}: {
  organization?: Organization;
  onSaved: (o: OrganizationDetail) => void;
}) {
  const save = useSaveOrganization(organization?.id);
  const industries = useIndustries(true);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: startingValues(organization),
  });
  const errors = form.formState.errors;

  const submit = form.handleSubmit((values) =>
    save.mutate(
      {
        name: values.name,
        website: values.website || null,
        industry: values.industry || null,
        notes: values.notes || null,
      },
      {
        onSuccess: (saved) => {
          toast.success('Organization saved');
          onSaved(saved);
        },
        onError: (error) => showSaveError(error, FIELDS, form.setError),
      },
    ),
  );

  return (
    <form noValidate onSubmit={submit}>
      <div className="grid gap-4">
        <Field id="organization-name" label="Name" required error={errors.name?.message}>
          <Input {...fieldAria('organization-name', errors.name?.message)} {...form.register('name')} />
        </Field>
        <Field id="organization-website" label="Website" error={errors.website?.message}>
          <Input
            {...fieldAria('organization-website', errors.website?.message)}
            placeholder="northwindsupply.com"
            {...form.register('website')}
          />
        </Field>
        <Field id="organization-industry" label="Industry" error={errors.industry?.message}>
          <Input
            {...fieldAria('organization-industry', errors.industry?.message)}
            list="organization-industries"
            autoComplete="off"
            {...form.register('industry')}
          />
          <datalist id="organization-industries">
            {(industries.data ?? []).map((industry) => (
              <option key={industry} value={industry} />
            ))}
          </datalist>
        </Field>
        <Field id="organization-notes" label="Notes" error={errors.notes?.message}>
          <Textarea rows={4} {...fieldAria('organization-notes', errors.notes?.message)} {...form.register('notes')} />
        </Field>
      </div>
      <FormButtons saveLabel="Save organization" saving={save.isPending} />
    </form>
  );
}
