'use client';

import { useState, type ReactNode } from 'react';
import { Puzzle } from 'lucide-react';
import { Button, toast } from '@oxneer/ui';
import { useController, useFormState, type Control } from 'react-hook-form';

import { Can } from '@/components/common/admin/Can';
import { FormSection } from '@/components/common/admin/FormSection';
import { SegmentedControl } from '@/components/common/admin/SegmentedControl';
import { P } from '@/lib/permissions';

import { withFieldsOf } from '../../_lib/insertion';
import type { TemplateFieldsValues } from '../../_lib/template-form';
import { DefinitionEditor } from '../editor/DefinitionEditor';
import { DefinitionPreview } from '../editor/DefinitionPreview';
import { ComponentInsertDialog } from './ComponentInsertDialog';

type FieldsView = 'build' | 'preview';

const FIELDS_VIEWS = [
  { value: 'build', label: 'Build' },
  { value: 'preview', label: 'Preview' },
] as const;

interface TemplateFieldsSectionProps<Values extends TemplateFieldsValues> {
  control: Control<Values>;
  disabled?: boolean;
  /** What follows the editor inside the section: what a save of the fields asks for. */
  children?: ReactNode;
}

/** The fields of a template: the editor that builds them, and the form they make. */
export function TemplateFieldsSection<Values extends TemplateFieldsValues>({
  control,
  disabled,
  children,
}: TemplateFieldsSectionProps<Values>) {
  // The section knows its one field by name, whatever else the form holds.
  const fields = control as unknown as Control<TemplateFieldsValues>;
  const [view, setView] = useState<FieldsView>('build');
  const [insertsComponent, setInsertsComponent] = useState(false);
  const properties = useController({ control: fields, name: 'properties' });
  const { errors } = useFormState({ control: fields });

  return (
    <FormSection
      title="Fields"
      description="A field is one value, a group of fields, or a list people add entries to."
    >
      <SegmentedControl
        label="Build the fields or try them"
        options={FIELDS_VIEWS}
        value={view}
        onChange={setView}
      />
      {view === 'build' ? (
        <DefinitionEditor
          path="properties"
          drafts={properties.field.value}
          onChange={properties.field.onChange}
          errors={errors}
          disabled={disabled}
          besideAdd={
            // The components are read for the choice: who may not read them is not offered it.
            <Can permission={P.components.read}>
              <Button
                type="button"
                variant="outline"
                disabled={disabled}
                onClick={() => setInsertsComponent(true)}
              >
                <Puzzle />
                Insert a component
              </Button>
            </Can>
          }
        />
      ) : (
        <DefinitionPreview drafts={properties.field.value} />
      )}
      {children}
      <ComponentInsertDialog
        open={insertsComponent}
        onClose={() => setInsertsComponent(false)}
        onInsert={(component) => {
          properties.field.onChange(withFieldsOf(properties.field.value, component.properties));
          toast.success(`The fields of ${component.name} were added at the end`);
        }}
      />
    </FormSection>
  );
}
