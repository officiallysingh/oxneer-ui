'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@oxneer/ui';
import { useWatch } from 'react-hook-form';

import { FormErrorSummary } from '@/components/common/admin/FormErrorSummary';
import { SaveButton } from '@/components/common/admin/SaveButton';
import { StickyActionBar } from '@/components/common/admin/StickyActionBar';

import { useComponentCreation } from '../../_hooks/useComponentCreation';
import { COMPONENTS } from '../../_lib/component-actions';
import { componentErrorItems } from '../../_lib/component-form';
import { ComponentFormFields } from './ComponentFormFields';

/** The form that creates a component. When it is created the list opens. */
export function ComponentCreateForm() {
  const router = useRouter();
  const { form, submit, isCreating } = useComponentCreation(() => router.push(COMPONENTS));
  const { errors, isSubmitted } = form.formState;
  const properties = useWatch({ control: form.control, name: 'properties' });

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="space-y-6">
      <FormErrorSummary
        errors={isSubmitted ? componentErrorItems(errors, properties) : []}
        action="to create this component"
      />
      <ComponentFormFields form={form} marksChange={false} disabled={isCreating} />
      <StickyActionBar>
        <Button asChild variant="ghost">
          <Link href={COMPONENTS}>Cancel</Link>
        </Button>
        <SaveButton saving={isCreating} label="Create component" />
      </StickyActionBar>
    </form>
  );
}
