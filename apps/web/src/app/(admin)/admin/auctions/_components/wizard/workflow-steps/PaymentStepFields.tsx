'use client';

import { useId, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import type {
  PaymentHeadBasisName,
  PaymentHeadTypeName,
  PaymentModeName,
  RefundabilityName,
} from '@oxneer/api';
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from '@oxneer/ui';

import { SegmentedControl } from '@/components/common/admin/SegmentedControl';
import { currencySymbol } from '@/lib/format/money';

import { modelQueries } from '../../../_hooks/modelQueries';
import {
  BASIS_LABELS,
  HEAD_EXAMPLES,
  HEAD_TYPE_LABELS,
  OUTCOME_WORDS,
  PRICE_MEANT,
  REFUNDABILITY_LABELS,
  answersOf,
  basesOf,
  headOfType,
  headProblemsOf,
  headTypesOf,
  headsWithChange,
  headsWithout,
  newHeadDraft,
  outcomesOf,
  type HeadContext,
  type HeadDraft,
  type HeadProblems,
} from '../../../_lib/wizard/payment-heads';
import { headContextOf, type StepDraft, type StepRules } from '../../../_lib/wizard/workflow-steps';
import { RuleIconButton } from '../offer-rules/RuleCardFrame';
import { ListNotRead } from '../ui/ListNotRead';
import { Field, MoneyField, MutedNote } from '../ui/wizard-ui';

const MODE_HINTS: Record<PaymentModeName, string> = {
  ONLINE: 'Paid on the platform: the money received completes the step.',
  OFFLINE:
    'Cash, cheque or bank transfer: the participant reports it, and the auctioneer confirms it.',
};

const TAX_FOLLOWS = 'A tax follows the head it is taken of.';

/** How the payment is made, chosen from the modes the platform lists. */
function PaymentModeField({
  mode,
  problem,
  onChange,
}: {
  mode: PaymentModeName;
  problem: string | undefined;
  onChange: (mode: PaymentModeName) => void;
}) {
  const modes = useQuery(modelQueries.paymentModes());

  if (modes.isPending) {
    return (
      <Field label="Paid">
        <Skeleton className="h-9 w-40" />
      </Field>
    );
  }
  if (modes.error) {
    return (
      <Field label="Paid">
        <ListNotRead what="The ways to pay" onReadAgain={() => void modes.refetch()} />
      </Field>
    );
  }
  return (
    <Field label="Paid" hint={MODE_HINTS[mode]} error={problem}>
      <SegmentedControl<PaymentModeName>
        label="Paid"
        options={modes.data.map((one) => ({
          value: one.name as PaymentModeName,
          label: one.label,
        }))}
        value={mode}
        onChange={onChange}
      />
    </Field>
  );
}

/** One choice out of a few, with the field's name as the control's name. */
function ChoiceSelect<Name extends string>({
  id,
  label,
  value,
  options,
  labels,
  placeholder,
  disabled = false,
  onChange,
}: {
  id: string;
  label: string;
  value: Name | '';
  options: readonly Name[];
  labels?: Record<Name, string>;
  placeholder?: string;
  disabled?: boolean;
  onChange: (value: Name) => void;
}) {
  return (
    <Select value={value} disabled={disabled} onValueChange={(picked) => onChange(picked as Name)}>
      <SelectTrigger id={id} aria-label={label} className="h-9">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {labels ? labels[option] : option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** What happens to the head's amount at each outcome it answers. */
function RefundTermsFields({
  id,
  head,
  context,
  onChange,
}: {
  id: string;
  head: HeadDraft;
  context: HeadContext;
  onChange: (change: Partial<HeadDraft>) => void;
}) {
  const outcomes = outcomesOf(head.type, context.phase);
  if (outcomes.length === 0) return <MutedNote>{TAX_FOLLOWS}</MutedNote>;

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {outcomes.map((outcome) => (
        <Field
          key={outcome}
          label={OUTCOME_WORDS[outcome].label}
          htmlFor={`${id}-${outcome}`}
          hint={OUTCOME_WORDS[outcome].hint}
        >
          <ChoiceSelect<RefundabilityName>
            id={`${id}-${outcome}`}
            label={OUTCOME_WORDS[outcome].label}
            value={head.refundTerms[outcome]}
            options={answersOf(head.type, outcome, context)}
            labels={REFUNDABILITY_LABELS}
            onChange={(answer) =>
              onChange({ refundTerms: { ...head.refundTerms, [outcome]: answer } })
            }
          />
        </Field>
      ))}
    </div>
  );
}

/** The amount of a head, or its percentage: of the price, or of another head of the payment. */
function HeadValueFields({
  id,
  head,
  others,
  context,
  problems,
  onChange,
}: {
  id: string;
  head: HeadDraft;
  /** The names of the other heads: what a percentage of a head can be taken of. */
  others: string[];
  context: HeadContext;
  problems: HeadProblems;
  onChange: (change: Partial<HeadDraft>) => void;
}) {
  if (head.basis === 'FIXED_AMOUNT') {
    return (
      <Field label={`Amount (${context.currency})`} htmlFor={`${id}-value`}>
        <MoneyField
          id={`${id}-value`}
          value={head.value}
          currency={currencySymbol(context.currency)}
          error={problems.value}
          onChange={(value) => onChange({ value })}
        />
      </Field>
    );
  }
  return (
    <>
      <Field
        label="Percentage (%)"
        htmlFor={`${id}-value`}
        hint={head.basis === 'PERCENTAGE_OF_PRICE' ? PRICE_MEANT[context.phase] : undefined}
        error={problems.value}
      >
        <Input
          id={`${id}-value`}
          type="number"
          min={0}
          step="0.01"
          inputMode="decimal"
          value={head.value}
          placeholder="0"
          onChange={(event) => onChange({ value: event.target.value })}
          className="h-9 tabular-nums"
        />
      </Field>
      {head.basis === 'PERCENTAGE_OF_HEAD' && (
        <Field label="Taken of" htmlFor={`${id}-base`} error={problems.baseHead}>
          <ChoiceSelect<string>
            id={`${id}-base`}
            label="Taken of"
            value={others.includes(head.baseHead) ? head.baseHead : ''}
            options={others}
            placeholder={others.length > 0 ? 'Choose a head' : 'No other named head yet'}
            disabled={others.length === 0}
            onChange={(baseHead) => onChange({ baseHead })}
          />
        </Field>
      )}
    </>
  );
}

/** One head: what it is called and for, what it is, how much, and what happens to it afterwards. */
function HeadFields({
  place,
  head,
  others,
  context,
  problems,
  onChange,
  onRemove,
}: {
  /** Its place among the heads, from 1: what the head is called until it has a name. */
  place: number;
  head: HeadDraft;
  others: string[];
  context: HeadContext;
  problems: HeadProblems;
  onChange: (change: Partial<HeadDraft>) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const bases = basesOf(head.type);

  return (
    <div role="group" aria-label={`Head ${place}`} className="space-y-3 px-3 py-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-foreground">Head {place}</p>
        <RuleIconButton label={`Remove head ${place}`} onClick={onRemove}>
          <Trash2 className="h-4 w-4" aria-hidden />
        </RuleIconButton>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Name" htmlFor={`${id}-name`} error={problems.name}>
          <Input
            id={`${id}-name`}
            value={head.name}
            maxLength={60}
            placeholder={HEAD_EXAMPLES[head.type].name}
            onChange={(event) => onChange({ name: event.target.value })}
            className="h-9"
          />
        </Field>
        <Field label="Description" htmlFor={`${id}-description`} error={problems.description}>
          <Input
            id={`${id}-description`}
            value={head.description}
            maxLength={200}
            placeholder={HEAD_EXAMPLES[head.type].description}
            onChange={(event) => onChange({ description: event.target.value })}
            className="h-9"
          />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type" htmlFor={`${id}-type`}>
          <ChoiceSelect<PaymentHeadTypeName>
            id={`${id}-type`}
            label="Type"
            value={head.type}
            options={headTypesOf(context.phase)}
            labels={HEAD_TYPE_LABELS}
            onChange={(type) => onChange(headOfType(head, type))}
          />
        </Field>
        <Field label="Basis" htmlFor={`${id}-basis`}>
          <ChoiceSelect<PaymentHeadBasisName>
            id={`${id}-basis`}
            label="Basis"
            value={head.basis}
            options={bases}
            labels={BASIS_LABELS}
            disabled={bases.length < 2}
            onChange={(basis) => onChange({ basis })}
          />
        </Field>
        <HeadValueFields
          id={id}
          head={head}
          others={others}
          context={context}
          problems={problems}
          onChange={onChange}
        />
      </div>
      <RefundTermsFields id={id} head={head} context={context} onChange={onChange} />
    </div>
  );
}

/**
 * What a payment step adds: how it is paid, and the heads it asks for. The amount due is the sum
 * of the heads. Each head's refund terms are preset here, because the backend has no defaults;
 * what a head can be and answer follows the backend's table, so that none is put together wrongly.
 */
export function PaymentStepFields({
  draft,
  rules,
  problems,
  onChange,
}: {
  draft: StepDraft;
  rules: StepRules;
  /** What the step's check or the backend found: with the mode, and with the heads as a whole. */
  problems: { mode?: string; heads?: string };
  onChange: (change: Partial<StepDraft>) => void;
}) {
  const context = headContextOf(rules);
  const added = useRef(0);
  // Each head says its own problem at its fields once the step was checked and found wanting.
  const showsHeadProblems = problems.heads !== undefined;

  function addHead() {
    added.current += 1;
    // A payment starts with a deposit; what joins it is most often a fee or a tax on one.
    const head = newHeadDraft('FEE', `${draft.key}-added-${added.current}`);
    onChange({ heads: [...draft.heads, head] });
  }

  return (
    <div className="space-y-3">
      <PaymentModeField
        mode={draft.mode}
        problem={problems.mode}
        onChange={(mode) => onChange({ mode })}
      />
      <Field
        label="Payment heads"
        hint="What the payment is made up of. The amount due is their sum."
        error={problems.heads}
      >
        {draft.heads.length > 0 && (
          <div className="divide-y divide-border rounded-md border border-border bg-background">
            {draft.heads.map((head, index) => (
              <HeadFields
                key={head.key}
                place={index + 1}
                head={head}
                others={draft.heads
                  .filter((other) => other.key !== head.key && other.name.trim() !== '')
                  .map((other) => other.name.trim())}
                context={context}
                problems={showsHeadProblems ? headProblemsOf(head, draft.heads, context) : {}}
                onChange={(change) =>
                  onChange({ heads: headsWithChange(draft.heads, head.key, change) })
                }
                onRemove={() => onChange({ heads: headsWithout(draft.heads, head.key) })}
              />
            ))}
          </div>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={addHead}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Add a head
        </Button>
      </Field>
    </div>
  );
}
