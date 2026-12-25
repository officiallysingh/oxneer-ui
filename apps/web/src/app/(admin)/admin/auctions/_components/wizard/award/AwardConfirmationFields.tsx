'use client';

import { SegmentedControl } from '@/components/common/admin/SegmentedControl';
import type { AwardLapseName } from '@oxneer/api';

import {
  LAPSE_CHOICES,
  confirmationToDescribe,
  type Confirmation,
} from '../../../_lib/wizard/award';
import { LengthFields } from '../ui/LengthFields';
import { PolicyDescription } from '../ui/LiveDescription';
import { Field } from '../ui/wizard-ui';

const CONFIRM_WITHIN = 'Confirm within';
const ON_LAPSE = 'If nobody decides in time';

/**
 * By when the auctioneer confirms the award, and what happens to one nobody decided. Under the
 * fields the platform says what they come to.
 */
export function AwardConfirmationFields({
  values,
  problems,
  onChange,
}: {
  values: Confirmation;
  problems: { confirmWithin?: string; onLapse?: string };
  onChange: (change: Partial<Confirmation>) => void;
}) {
  const chosen = LAPSE_CHOICES.find((choice) => choice.value === values.onLapse);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
        <Field label={CONFIRM_WITHIN} hint="Counted from the close." error={problems.confirmWithin}>
          <LengthFields
            name={CONFIRM_WITHIN}
            length={values.confirmWithin}
            onChange={(confirmWithin) => onChange({ confirmWithin })}
          />
        </Field>
        <Field label={ON_LAPSE} hint={chosen?.says} error={problems.onLapse}>
          <SegmentedControl<AwardLapseName>
            label={ON_LAPSE}
            options={LAPSE_CHOICES}
            value={values.onLapse}
            onChange={(onLapse) => onChange({ onLapse })}
          />
        </Field>
      </div>
      <PolicyDescription policy={confirmationToDescribe(values)} />
    </div>
  );
}
