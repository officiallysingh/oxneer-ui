'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@oxneer/ui';
import { useWatch } from 'react-hook-form';

import { FormErrorSummary } from '@/components/common/admin/FormErrorSummary';
import { SaveButton } from '@/components/common/admin/SaveButton';
import { StickyActionBar } from '@/components/common/admin/StickyActionBar';

import { TemplateDetailsSection } from '../../../_components/form/TemplateDetailsSection';
import { TemplateFieldsSection } from '../../../_components/form/TemplateFieldsSection';
import { templateErrorItems } from '../../../_lib/template-form';

import { useComponentCreation } from '../../_hooks/useComponentCreation';
import { COMPONENTS } from '../../_lib/component-actions';

/** The form that creates a component. When it is created the list opens. */
export function ComponentCreateForm() {
  const router = useRouter();
  const { form, submit, isCreating } = useComponentCreation(() => router.push(COMPONENTS));
  const { errors, isSubmitted } = form.formState;
  const properties = useWatch({ control: form.control, name: 'properties' });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="space-y-6">
      <FormErrorSummary
        errors={isSubmitted ? templateErrorItems(errors, properties) : []}
        action="to create this component"
      />
      <TemplateDetailsSection
        control={form.control}
        about="A component is a set of fields kept to be put into catalogues and forms."
        one="component"
        marksChange={false}
        namePlaceholder="Dimensions"
        descriptionPlaceholder="Length, width and height of a packed item"
        disabled={isCreating}
      />
      <TemplateFieldsSection control={form.control} disabled={isCreating} />
      <StickyActionBar>
        <Button asChild variant="ghost">
          <Link href={COMPONENTS}>Cancel</Link>
        </Button>
        <SaveButton saving={isCreating} label="Create component" />
      </StickyActionBar>
    </form>
  );
}
