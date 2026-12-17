import { zodResolver } from '@hookform/resolvers/zod';
import { addDays, format } from 'date-fns';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Field, fieldAria, FormButtons, FormDialog, showSaveError } from '@/components/FormDialog';
import { RecordPicker, type PickedRecord } from '@/components/RecordPicker';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { todayIso } from '@/lib/format';
import { isClosed, STAGES, stageName, usualProbability, type Stage } from '@/lib/stages';
import { useSaveDeal, type Deal, type DealDetail } from './api';

export const MAX_VALUE = 1_000_000_000;
const VALUE_MESSAGE = 'Enter a value from $0 to $1,000,000,000';
const PROBABILITY_MESSAGE = 'Enter a probability from 0 to 100';
/** A new deal's close date: 30 days from today. */
const DAYS_TO_CLOSE = 30;

/** "48,000" or "$48000" as a whole number, or null when it isn't one. */
function wholeNumber(text: string) {
  const digits = text.replace(/[$,\s]/g, '');
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(200, 'Use 200 characters or fewer'),
  organization: z.custom<PickedRecord | null>(),
  contact: z.custom<PickedRecord | null>(),
  stage: z.enum(STAGES, { message: 'Pick a stage' }),
  value: z.string().refine((text) => {
    const n = wholeNumber(text);
    return n !== null && n <= MAX_VALUE;
  }, VALUE_MESSAGE),
  probability: z.string().refine((text) => {
    const n = wholeNumber(text.replace('%', ''));
    return n !== null && n <= 100;
  }, PROBABILITY_MESSAGE),
  close_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a close date'),
});
type Values = z.infer<typeof schema>;

/** The server's names for the fields, and the form's. */
const SERVER_FIELDS = {
  name: 'name',
  organization_id: 'organization',
  contact_id: 'contact',
  stage: 'stage',
  value: 'value',
  probability: 'probability',
  close_date: 'close_date',
} as const satisfies Record<string, keyof Values>;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The deal to edit. Left out, the form adds a new one. */
  deal?: Deal | DealDetail;
  /** A new deal's stage: the column it's added in, or New. */
  stage?: Stage;
  onSaved?: (deal: DealDetail) => void;
};

export function DealForm({ open, onOpenChange, deal, stage, onSaved }: Props) {
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title={deal ? 'Edit deal' : 'New deal'} width={560}>
      <DealFields
        deal={deal}
        stage={stage}
        onSaved={(saved) => {
          onOpenChange(false);
          onSaved?.(saved);
        }}
      />
    </FormDialog>
  );
}

function startingValues(deal: Deal | DealDetail | undefined, stage: Stage = 'new'): Values {
  if (deal) {
    return {
      name: deal.name,
      organization:
        deal.organization_id && deal.organization_name
          ? { id: deal.organization_id, name: deal.organization_name }
          : null,
      contact: deal.contact_id && deal.contact_name ? { id: deal.contact_id, name: deal.contact_name } : null,
      stage: deal.stage,
      value: String(deal.value),
      probability: String(deal.probability),
      close_date: deal.close_date,
    };
  }
  return {
    name: '',
    organization: null,
    contact: null,
    stage,
    value: '',
    probability: String(usualProbability(stage)),
    close_date: isClosed(stage) ? todayIso() : format(addDays(new Date(), DAYS_TO_CLOSE), 'yyyy-MM-dd'),
  };
}

type Notes = { probability?: string; close_date?: string; organization?: string };

function DealFields({
  deal,
  stage,
  onSaved,
}: {
  deal?: Deal | DealDetail;
  stage?: Stage;
  onSaved: (d: DealDetail) => void;
}) {
  const save = useSaveDeal(deal?.id);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: startingValues(deal, stage),
  });
  const errors = form.formState.errors;
  // The short notes under fields the form filled in. A hand edit clears its note.
  const [notes, setNotes] = useState<Notes>({});

  const stageField = form.register('stage', {
    onChange: (event) => {
      const picked = event.target.value as Stage;
      const probability = usualProbability(picked);
      form.setValue('probability', String(probability), { shouldValidate: true });
      const next: Notes = { ...notes, probability: `Set to ${stageName(picked)}'s usual ${probability}%` };
      if (isClosed(picked)) {
        form.setValue('close_date', todayIso(), { shouldValidate: true });
        next.close_date = 'Set to today';
      }
      setNotes(next);
    },
  });
  const probabilityField = form.register('probability', {
    onChange: () => setNotes((n) => ({ ...n, probability: undefined })),
  });
  const closeDateField = form.register('close_date', {
    onChange: () => setNotes((n) => ({ ...n, close_date: undefined })),
  });

  const submit = form.handleSubmit((values) =>
    save.mutate(
      {
        name: values.name,
        organization_id: values.organization?.id ?? null,
        contact_id: values.contact?.id ?? null,
        stage: values.stage,
        value: wholeNumber(values.value)!,
        probability: wholeNumber(values.probability.replace('%', ''))!,
        close_date: values.close_date,
      },
      {
        onSuccess: (saved) => {
          toast.success('Deal saved');
          onSaved(saved);
        },
        onError: (error) =>
          showSaveError(error, Object.keys(SERVER_FIELDS) as (keyof typeof SERVER_FIELDS)[], (field, e) =>
            form.setError(SERVER_FIELDS[field], e),
          ),
      },
    ),
  );

  return (
    <form noValidate onSubmit={submit}>
      <div className="grid gap-4">
        <Field id="deal-name" label="Name" required error={errors.name?.message}>
          <Input {...fieldAria('deal-name', errors.name?.message)} autoComplete="off" {...form.register('name')} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field
            id="deal-organization"
            label="Organization"
            error={errors.organization?.message}
            note={notes.organization}
          >
            <Controller
              control={form.control}
              name="organization"
              render={({ field }) => (
                <RecordPicker
                  id="deal-organization"
                  kind="organizations"
                  value={field.value}
                  onChange={(value) => {
                    field.onChange(value);
                    setNotes((n) => ({ ...n, organization: undefined }));
                  }}
                  noneLabel="No organization"
                  invalid={!!errors.organization}
                  describedBy={
                    errors.organization
                      ? 'deal-organization-error'
                      : notes.organization
                        ? 'deal-organization-note'
                        : undefined
                  }
                />
              )}
            />
          </Field>
          <Field id="deal-contact" label="Main contact" error={errors.contact?.message}>
            <Controller
              control={form.control}
              name="contact"
              render={({ field }) => (
                <RecordPicker
                  id="deal-contact"
                  kind="contacts"
                  value={field.value}
                  onChange={(value) => {
                    field.onChange(value);
                    // Picking a main contact fills in an empty organization.
                    if (value?.organization && !form.getValues('organization')) {
                      form.setValue('organization', value.organization);
                      setNotes((n) => ({ ...n, organization: `Filled in from ${value.name}` }));
                    }
                  }}
                  noneLabel="No main contact"
                  invalid={!!errors.contact}
                  describedBy={errors.contact ? 'deal-contact-error' : undefined}
                />
              )}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field id="deal-stage" label="Stage" required error={errors.stage?.message}>
            <NativeSelect {...fieldAria('deal-stage', errors.stage?.message)} {...stageField}>
              {STAGES.map((value) => (
                <option key={value} value={value}>
                  {stageName(value)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id="deal-value" label="Value (USD)" required error={errors.value?.message}>
            <Input
              {...fieldAria('deal-value', errors.value?.message)}
              inputMode="numeric"
              autoComplete="off"
              placeholder="48000"
              className="num"
              {...form.register('value')}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field
            id="deal-probability"
            label="Probability of close (%)"
            required
            error={errors.probability?.message}
            note={notes.probability}
          >
            <Input
              {...fieldAria('deal-probability', errors.probability?.message, notes.probability)}
              inputMode="numeric"
              autoComplete="off"
              className="num"
              {...probabilityField}
            />
          </Field>
          <Field
            id="deal-close-date"
            label="Close date"
            required
            error={errors.close_date?.message}
            note={notes.close_date}
          >
            <Input
              type="date"
              {...fieldAria('deal-close-date', errors.close_date?.message, notes.close_date)}
              className="num"
              {...closeDateField}
            />
          </Field>
        </div>
      </div>
      <FormButtons saveLabel="Save deal" saving={save.isPending} />
    </form>
  );
}
