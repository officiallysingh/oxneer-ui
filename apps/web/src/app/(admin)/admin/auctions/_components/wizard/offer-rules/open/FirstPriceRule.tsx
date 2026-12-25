'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { useAuctionSetup } from '../../../../_context';
import { usePriceProgressionChanges } from '../../../../_hooks/usePriceRuleChanges';
import { NEW_SAVED_CLOCK_RULE, NEW_SAVED_RULE } from '../../../../_lib/wizard/saved-price-rules';
import type { PriceWindow } from '../../../../_lib/wizard/types';
import { MutedNote } from '../../ui/wizard-ui';
import { SavedRuleEditor } from './SavedRuleEditor';
import type { RulesSurroundings } from './SavedRuleList';

/**
 * An open or a clocked auction that holds no price rules: it was sealed before. Its first rule is
 * added here, of the kind its mechanism takes, and runs until the close.
 */
export function FirstPriceRule({ symbol, isClocked, move }: RulesSurroundings) {
  const setup = useAuctionSetup();
  const changes = usePriceProgressionChanges(setup);
  const [isAdding, setIsAdding] = useState(false);

  async function add(rule: PriceWindow) {
    const outcome = await changes.start(rule);
    if (outcome.saved) setIsAdding(false);
    return outcome;
  }

  if (isAdding) {
    return (
      <div className="rounded-md border border-border">
        <SavedRuleEditor
          label="Rule 1"
          rule={isClocked ? NEW_SAVED_CLOCK_RULE : NEW_SAVED_RULE}
          isLast
          symbol={symbol}
          move={move}
          kindCanChange
          saveLabel="Add rule"
          busy={changes.busy}
          onSave={add}
          onCancel={() => setIsAdding(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <MutedNote>
        No price rules are saved. {isClocked ? 'A clocked' : 'An open'} auction needs at least one.
      </MutedNote>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setIsAdding(true)}
        className="h-8 gap-1.5 text-xs"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
        Add a rule
      </Button>
    </div>
  );
}
