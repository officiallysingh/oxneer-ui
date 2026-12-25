'use client';

import type { BasicsState } from '../../../_lib/wizard/types';
import { useAuctionSetupIfCreated } from '../../../_context';
import { AuctioneersRow } from '../basics/AuctioneersRow';
import { AuctionFilesRow } from '../basics/AuctionFiles';
import { AuctionRows } from '../basics/AuctionRows';
import { RegionalSettingsRow } from '../basics/RegionalSettingsRow';
import { SubCategoriesRow } from '../basics/SubCategoriesRow';
import { UnitSection } from '../basics/UnitSection';
import { useRevealFirstError } from '../basics/useRevealFirstError';
import { WizardSection } from '../ui/wizard-ui';

/** Setup screen 1: what the auction is, its settings, and the unit it offers. */
export function Step1BasicsUnit({
  form,
  onChange,
  onPrefill = onChange,
  errors,
}: {
  form: BasicsState;
  onChange: (patch: Partial<BasicsState>) => void;
  /** Takes what the screen fills in by itself, which is no change the person made. */
  onPrefill?: (patch: Partial<BasicsState>) => void;
  errors: Record<string, string>;
}) {
  useRevealFirstError(errors);
  const isNew = useAuctionSetupIfCreated() === null;

  return (
    <div className="space-y-3">
      <WizardSection title="The auction" hint="How it runs, and who can join.">
        <AuctionRows form={form} onChange={onChange} errors={errors} />
        <RegionalSettingsRow form={form} onChange={onChange} errors={errors} />
        <AuctioneersRow
          auctioneers={form.auctioneers}
          onChange={(auctioneers) => onChange({ auctioneers })}
          onPreselect={(auctioneers) => onPrefill({ auctioneers })}
          error={errors.auctioneers}
          isNew={isNew}
        />
        <SubCategoriesRow
          picked={form.subCategories}
          onChange={(subCategories) => onChange({ subCategories })}
          error={errors.subCategories}
        />
        <AuctionFilesRow />
      </WizardSection>
      <UnitSection form={form} onChange={onChange} errors={errors} />
    </div>
  );
}
