'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@oxneer/ui';

import ConfirmDialog from '@/components/common/admin/ConfirmDialog';

import { useAuctionSetup } from '../../../../_context';
import { usePriceProgressionChanges } from '../../../../_hooks/usePriceRuleChanges';
import type { PriceWindow } from '../../../../_lib/wizard/types';
import { RowProblem } from '../DoesNotApply';
import { SavedRuleList, type RulesSurroundings } from './SavedRuleList';

/**
 * The price rules of an auction that is sealed now: a sealed auction takes none, so they are
 * shown as they are and deleted together.
 */
export function LeftoverPriceRules({
  rules,
  progressionId,
  ...surroundings
}: RulesSurroundings & {
  rules: PriceWindow[];
  /** Null where they cannot be deleted: the auction is published, or its rules are not read yet. */
  progressionId: string | null;
}) {
  const setup = useAuctionSetup();
  const changes = usePriceProgressionChanges(setup);
  const [isAsking, setIsAsking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function deleteAll(id: string) {
    setIsAsking(false);
    setProblem(null);
    const outcome = await changes.removeAll(id);
    if (!outcome.saved) setProblem(outcome.problem);
  }

  return (
    <div className="space-y-2">
      <SavedRuleList rules={rules} isClocked={surroundings.isClocked} />
      <p className="text-[11px] text-warning">
        Price rules do not apply to a sealed auction: delete them.
      </p>
      {progressionId && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={changes.busy}
          onClick={() => setIsAsking(true)}
          className="h-8 gap-1.5 text-xs"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
          Delete the price rules
        </Button>
      )}
      <RowProblem message={problem} />
      <ConfirmDialog
        open={isAsking}
        title="Delete the price rules?"
        description={`${rules.length === 1 ? 'The one rule is' : `All ${rules.length} rules are`} deleted together. A sealed auction takes none.`}
        confirmLabel="Delete rules"
        onConfirm={() => progressionId && void deleteAll(progressionId)}
        onCancel={() => setIsAsking(false)}
      />
    </div>
  );
}
