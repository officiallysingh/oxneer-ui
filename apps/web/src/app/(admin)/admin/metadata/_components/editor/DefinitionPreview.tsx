'use client';

import { useMemo, useState } from 'react';

import { AttrForm } from '@/components/common/attributes/AttrForm';
import { AttrValues } from '@/components/common/attributes/AttrValues';
import { initialValuesOf, type PropertyValues } from '@/lib/attributes/form-values';

import { definitionsOf, type PropertyDraft } from '../../_lib/property-draft';

interface DefinitionPreviewProps {
  drafts: readonly PropertyDraft[];
}

/**
 * The fields as a person will meet them: the form to fill, and beside it what was filled in as a
 * listing shows it. Nothing typed here is saved.
 */
export function DefinitionPreview({ drafts }: DefinitionPreviewProps) {
  // A field without a name has no key to hold a value under: it shows once it is named.
  const definitions = useMemo(
    () => definitionsOf(drafts.filter((draft) => draft.name.trim() !== '')),
    [drafts],
  );
  const [typed, setTyped] = useState<PropertyValues | null>(null);
  const values = typed ?? initialValuesOf(definitions);

  if (definitions.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Add a field and give it a name to see it here.
      </p>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section aria-label="As a form" className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          As a form
        </h4>
        <AttrForm definitions={definitions} values={values} onChange={setTyped} />
        <p className="text-[13px] text-muted-foreground">
          Try the fields. Nothing typed here is saved, and a file can be chosen only in a real form.
        </p>
      </section>
      <section aria-label="As it is shown" className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          As it is shown
        </h4>
        <AttrValues definitions={definitions} values={values} />
      </section>
    </div>
  );
}
