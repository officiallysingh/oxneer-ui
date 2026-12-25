'use client';

import { useId, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@oxneer/ui';

import { OPEN_EDITOR_SLOT, useOpenEditor } from '../../../../_hooks/useOpenEditor';
import { useRuleDescriptions } from '../../../../_hooks/usePreview';
import type { RuleChangeOutcome } from '../../../../_hooks/usePriceRuleChanges';
import type { ClockMove } from '../../../../_lib/wizard/clock';
import { ruleProblemOf, type RulePlace } from '../../../../_lib/wizard/saved-price-rules';
import type { PriceWindow } from '../../../../_lib/wizard/types';
import { RuleDescription } from '../../ui/LiveDescription';
import { Field } from '../../ui/wizard-ui';
import { ClockRuleFields } from '../clock/ClockRuleFields';
import { PriceRuleFields } from './PriceRuleFields';

/** The only rule of an auction: there are no others to describe it among. */
const alone = (rule: PriceWindow): PriceWindow[] => [rule];

/**
 * One rule of a saved auction edited on its own and saved on its own: a saved rule, which keeps
 * its kind and its place, or a new one, which is given a place before the last. While it is
 * edited the platform describes it, as it would stand among the other rules.
 */
export function SavedRuleEditor({
  label,
  rule,
  isLast,
  symbol,
  move,
  places,
  kindCanChange = Boolean(places),
  amongRules = alone,
  saveLabel,
  busy,
  onSave,
  onCancel,
}: {
  /** "Rule 2", or "New rule". */
  label: string;
  rule: PriceWindow;
  isLast: boolean;
  symbol: string;
  /** Which way a clock rule moves the price. */
  move: ClockMove;
  /** Where a new rule can go. Left out for a rule that has its place: a saved one, or the first. */
  places?: RulePlace[];
  /** A new rule is of any kind the mechanism takes; a saved one keeps its kind. */
  kindCanChange?: boolean;
  /** All the rules as they would be with this one saved, at the place chosen for a new one. */
  amongRules?: (rule: PriceWindow, order: number | null) => PriceWindow[];
  saveLabel: string;
  busy: boolean;
  onSave: (rule: PriceWindow, order: number | null) => Promise<RuleChangeOutcome>;
  onCancel: () => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(rule);
  const [order, setOrder] = useState<number | null>(places?.[0]?.order ?? null);
  const [problem, setProblem] = useState<string | null>(null);
  const editor = useOpenEditor();
  const allRules = amongRules(draft, order);
  const evaluation = useRuleDescriptions(allRules)[allRules.indexOf(draft)] ?? null;

  function changeDraft(change: Partial<PriceWindow>) {
    setProblem(null);
    setDraft((before) => ({ ...before, ...change }));
  }

  async function save() {
    const ownProblem = ruleProblemOf(draft, label, isLast);
    if (ownProblem) return setProblem(ownProblem);
    setProblem(null);
    const outcome = await onSave(draft, order);
    if (!outcome.saved) setProblem(outcome.problem);
  }

  return (
    <div
      ref={editor}
      data-slot={OPEN_EDITOR_SLOT}
      role="group"
      aria-label={label}
      className="space-y-3 bg-muted/30 px-3 py-3"
    >
      <p className="text-xs font-semibold text-foreground">{label}</p>

      {places && (
        <Field label="Where it runs" htmlFor={`${id}-place`} className="sm:max-w-xs">
          <Select value={String(order)} onValueChange={(value) => setOrder(Number(value))}>
            <SelectTrigger id={`${id}-place`} aria-label="Where it runs" className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {places.map((place) => (
                <SelectItem key={place.order} value={String(place.order)}>
                  {place.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}

      {draft.type === 'CLOCK' ? (
        <ClockRuleFields
          rule={draft}
          label={label}
          isLast={isLast}
          symbol={symbol}
          move={move}
          onChange={changeDraft}
        />
      ) : (
        <PriceRuleFields
          rule={draft}
          label={label}
          isLast={isLast}
          symbol={symbol}
          kindIsFixed={!kindCanChange}
          onChange={changeDraft}
        />
      )}

      <RuleDescription evaluation={evaluation} />

      {problem && (
        <p role="alert" className="text-[11px] text-destructive">
          {problem}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" size="sm" disabled={busy} onClick={() => void save()}>
          {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden />}
          {saveLabel}
        </Button>
      </div>
    </div>
  );
}
