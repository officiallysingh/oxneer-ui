'use client';

/**
 * The Offer rules screen's form and its save. Until the offer rules are set, one save sets the
 * protocol and the rules together; afterwards the protocol alone is sent, whole, when it changed.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { changeProtocol, setOfferRules } from '@oxneer/api';
import { useRef, useState } from 'react';
import { useForm, type Resolver, type UseFormReturn } from 'react-hook-form';

import { api } from '@/lib/api';
import { tellProblem } from '@/lib/forms/show-problem';

import {
  fieldProblemsOf,
  hasOfferRules,
  offerRulesInputOf,
  offerRulesRules,
  offerRulesValuesOf,
  protocolChangeOf,
  protocolOnlyRules,
  type OfferRulesField,
  type OfferRulesValues,
} from '../_lib/wizard/offer-rules';
import { savedProgressionOf } from '../_lib/wizard/saved-price-rules';
import type { PriceWindow } from '../_lib/wizard/types';
import { isAnsweredBySetup, type AuctionSetup } from './useAuctionSetup';

/** The form's fields in the order of the screen: the first one with a problem is brought into view. */
const FIELDS_IN_ORDER: OfferRulesField[] = [
  'mechanism',
  'clockFormat',
  'onThreshold',
  'responseTime',
  'offerVisibility',
  'participantVisibility',
  'rules',
  'clockRules',
];

/** The id of the row a field is shown in. */
export const offerRulesRowId = (field: OfferRulesField) => `offer-rules-${field}`;

function revealFirstOf(fields: readonly string[]): void {
  const first = FIELDS_IN_ORDER.find((field) => fields.includes(field));
  if (!first) return;
  const row = document.getElementById(offerRulesRowId(first));
  row?.scrollIntoView({ block: 'center' });
  row?.focus({ preventScroll: true });
}

/** The rules the first save set: those of the mechanism that was chosen. */
function rulesSentWith(values: OfferRulesValues): PriceWindow[] {
  if (values.mechanism === 'OPEN') return values.rules;
  return values.mechanism === 'CLOCKED' ? values.clockRules : [];
}

export interface OfferRulesForm {
  form: UseFormReturn<OfferRulesValues>;
  /** The offer rules are set: the protocol changes as a block, each rule on its own. */
  isSet: boolean;
  /** The saved price rules, in the order they run. */
  savedRules: PriceWindow[];
  /**
   * The saved price progression's id, under which its rules are added and deleted. Null while
   * the auction has none, or while the rules just set are not read back yet.
   */
  progressionId: string | null;
  /** Checks and saves the form. Answers whether everything it holds is saved now. */
  save: () => Promise<boolean>;
}

export function useOfferRulesForm(setup: AuctionSetup): OfferRulesForm {
  const { auctionId } = setup;
  const isRead = hasOfferRules(setup.auction);
  // The first save sets them; the read that shows them comes a moment later.
  const [rulesSetHere, setRulesSetHere] = useState<PriceWindow[] | null>(null);
  const isSet = isRead || rulesSetHere !== null;

  const [filledWith] = useState(() => offerRulesValuesOf(setup.filledFrom));
  // What the auction holds as this form knows it: a later save sends what changed since.
  const saved = useRef(filledWith);
  const form = useForm<OfferRulesValues>({
    resolver: zodResolver(
      isSet ? protocolOnlyRules : offerRulesRules,
    ) as Resolver<OfferRulesValues>,
    defaultValues: filledWith,
  });

  async function send(values: OfferRulesValues): Promise<void> {
    if (!isSet) {
      const rules = offerRulesInputOf(values);
      await setup.save((ifMatch) => setOfferRules(api, auctionId, rules, ifMatch));
      setRulesSetHere(rulesSentWith(values));
      return;
    }
    const protocol = protocolChangeOf(saved.current, values);
    if (protocol) await setup.save((ifMatch) => changeProtocol(api, auctionId, protocol, ifMatch));
  }

  function showRefusal(error: unknown, sent: OfferRulesValues): void {
    // A setup changed elsewhere, or published meanwhile: the wizard's frame says so.
    if (isAnsweredBySetup(error)) return;
    const problems = fieldProblemsOf(error, sent.mechanism);
    if (problems.length === 0) return tellProblem(error);

    const messagesOf = new Map<OfferRulesField, string[]>();
    for (const { field, message } of problems) {
      messagesOf.set(field, [...(messagesOf.get(field) ?? []), message]);
    }
    for (const [field, messages] of messagesOf) {
      form.setError(field, { type: 'server', message: [...new Set(messages)].join(' · ') });
    }
    revealFirstOf([...messagesOf.keys()]);
  }

  async function save(): Promise<boolean> {
    let isSaved = false;
    await form.handleSubmit(
      async (values) => {
        try {
          await send(values);
          saved.current = values;
          form.reset(values);
          isSaved = true;
        } catch (error) {
          showRefusal(error, values);
        }
      },
      (problems) => revealFirstOf(Object.keys(problems)),
    )();
    return isSaved;
  }

  const progression = isRead ? savedProgressionOf(setup.auction) : null;
  const savedRules = progression?.rules ?? rulesSetHere ?? [];
  return { form, isSet, savedRules, progressionId: progression?.id ?? null, save };
}
