'use client';

import { cn } from '@oxneer/ui';

import { PRESETS } from '../../../_lib/wizard/steps';
import type { BasicsState } from '../../../_lib/wizard/types';
import { ModelChoiceGroup } from '../ui/ModelChoiceGroup';
import { Field, WizardRow, inputClass, selectClass, subLabelClass } from '../ui/wizard-ui';
import { TagsField } from './TagsField';

/** What the auction is: its type, direction and access, and the texts people see first. */
export function AuctionRows({
  form,
  onChange,
  errors,
}: {
  form: BasicsState;
  onChange: (patch: Partial<BasicsState>) => void;
  errors: Record<string, string>;
}) {
  const isForward = form.direction === 'FORWARD';

  return (
    <>
      <WizardRow label="Auction type" description="Decides how rounds and stages run.">
        <ModelChoiceGroup
          list="auctionTypes"
          label="Auction type"
          columns={3}
          value={form.format}
          // The backend lists the types that are built: today the one a new auction has.
          onChange={(format) => onChange({ format: format as BasicsState['format'] })}
        />
      </WizardRow>

      {/* Before Direction: a preset sets the direction, so choosing one after
        picking a direction would quietly overwrite it. */}
      <WizardRow
        label="Preset"
        description="Optional. Sets the direction of a standard setup; you can still change it. The offer rules and the award are set on their own screens."
      >
        <Field label="Start from" htmlFor="preset" className="max-w-md">
          <select
            id="preset"
            value={form.preset}
            onChange={(e) => onChange({ preset: e.target.value })}
            className={selectClass}
          >
            {PRESETS.map((preset) => (
              <option key={preset.value} value={preset.value}>
                {preset.label}
              </option>
            ))}
          </select>
        </Field>
      </WizardRow>

      <WizardRow
        label="Direction and access"
        description="Selling or buying, and who can join. Private auctions are invite-only: you invite people after you publish."
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="space-y-1.5">
            <p className={subLabelClass}>Direction</p>
            <ModelChoiceGroup
              list="directions"
              label="Direction"
              value={form.direction}
              onChange={(direction) =>
                onChange({ direction: direction as BasicsState['direction'] })
              }
            />
          </div>
          <div className="space-y-1.5">
            <p className={subLabelClass}>Who can join</p>
            <ModelChoiceGroup
              list="accessibilities"
              label="Who can join"
              value={form.accessibility}
              onChange={(accessibility) =>
                onChange({ accessibility: accessibility as BasicsState['accessibility'] })
              }
            />
          </div>
        </div>
      </WizardRow>

      <WizardRow label="About the auction" description="What bidders see first.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Title" htmlFor="title" error={errors.title}>
            <input
              id="title"
              value={form.title}
              maxLength={100}
              onChange={(e) => onChange({ title: e.target.value })}
              placeholder={
                isForward ? 'Used car sale: Toyota Innova 2019' : 'School uniform supply'
              }
              className={inputClass}
            />
          </Field>
          <Field label="Reference ID" htmlFor="referenceId" optional error={errors.referenceId}>
            <input
              id="referenceId"
              value={form.referenceId}
              onChange={(e) => onChange({ referenceId: e.target.value })}
              placeholder="e.g. AXN_0001"
              className={cn(inputClass, 'font-mono')}
            />
          </Field>
        </div>
        <Field
          label="Description"
          htmlFor="description"
          optional
          className="mt-3"
          error={errors.description}
        >
          <textarea
            id="description"
            rows={3}
            value={form.description}
            maxLength={256}
            onChange={(e) => onChange({ description: e.target.value })}
            placeholder={
              isForward
                ? 'What bidders should know before they join'
                : 'What suppliers should know before they join'
            }
            className={cn(inputClass, 'resize-y')}
          />
        </Field>
        <TagsField tags={form.tags} onChange={(tags) => onChange({ tags })} error={errors.tags} />
      </WizardRow>
    </>
  );
}
