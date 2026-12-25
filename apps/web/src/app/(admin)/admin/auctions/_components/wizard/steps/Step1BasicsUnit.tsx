'use client';

import type { BasicsState } from '../../../_lib/wizard/types';
import { AuctionRows } from '../basics/AuctionRows';
import { RegionalSettingsRow } from '../basics/RegionalSettingsRow';
import { UnitSection } from '../basics/UnitSection';
import { useRevealFirstError } from '../basics/useRevealFirstError';
import { WizardSection } from '../ui/wizard-ui';

/** Setup screen 1: what the auction is, its settings, and the unit it offers. */
export function Step1BasicsUnit({
  form,
  onChange,
  errors,
}: {
  form: BasicsState;
  onChange: (patch: Partial<BasicsState>) => void;
  errors: Record<string, string>;
}) {
  useRevealFirstError(errors);

  return (
    <div className="space-y-3">
      <WizardSection title="The auction" hint="How it runs, and who can join.">
        <AuctionRows form={form} onChange={onChange} errors={errors} />
        <RegionalSettingsRow form={form} onChange={onChange} errors={errors} />
      </WizardSection>
      <UnitSection form={form} onChange={onChange} errors={errors} />
    </div>
  );
}
