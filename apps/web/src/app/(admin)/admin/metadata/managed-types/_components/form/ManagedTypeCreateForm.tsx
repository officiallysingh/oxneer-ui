'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ManagedTypeKind } from '@oxneer/api';
import { Button } from '@oxneer/ui';
import { useWatch } from 'react-hook-form';

import { FormErrorSummary } from '@/components/common/admin/FormErrorSummary';
import { SaveButton } from '@/components/common/admin/SaveButton';
import { StickyActionBar } from '@/components/common/admin/StickyActionBar';

import { TemplateDetailsSection } from '../../../_components/form/TemplateDetailsSection';
import { TemplateFieldsSection } from '../../../_components/form/TemplateFieldsSection';
import { templateErrorItems, type TemplateFormValues } from '../../../_lib/template-form';
import { useManagedTypeCreation } from '../../_hooks/useManagedTypeCreation';
import { KINDS, managedTypeHref } from '../../_lib/kinds';
import { DETAILS_PLACEHOLDERS } from './placeholders';

interface ManagedTypeCreateFormProps {
  kind: ManagedTypeKind;
  /** Empty, or the fields of the type that is duplicated. */
  initial: TemplateFormValues;
}

/** The form that creates a catalogue or a form, with its first revision. When it is created the list opens. */
export function ManagedTypeCreateForm({ kind, initial }: ManagedTypeCreateFormProps) {
  const router = useRouter();
  const words = KINDS[kind];
  const list = managedTypeHref(kind).list;
  const { form, submit, isCreating } = useManagedTypeCreation(kind, initial, () =>
    router.push(list),
  );
  const { errors, isSubmitted } = form.formState;
  const properties = useWatch({ control: form.control, name: 'properties' });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="space-y-6">
      <FormErrorSummary
        errors={isSubmitted ? templateErrorItems(errors, properties) : []}
        action={`to create this ${words.one}`}
      />
      <TemplateDetailsSection
        control={form.control}
        about={`What the lists show of the ${words.one} and find it by.`}
        one={words.one}
        marksChange={false}
        descriptionRequired
        namePlaceholder={DETAILS_PLACEHOLDERS[kind].name}
        descriptionPlaceholder={DETAILS_PLACEHOLDERS[kind].description}
        disabled={isCreating}
      />
      <TemplateFieldsSection control={form.control} disabled={isCreating} />
      <StickyActionBar status="The fields are saved as revision 1">
        <Button asChild variant="ghost">
          <Link href={list}>Cancel</Link>
        </Button>
        <SaveButton saving={isCreating} label={`Create ${words.one}`} />
      </StickyActionBar>
    </form>
  );
}
