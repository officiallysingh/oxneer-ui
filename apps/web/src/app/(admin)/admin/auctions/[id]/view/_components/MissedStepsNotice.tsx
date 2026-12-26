'use client';

import type { Auction } from '@oxneer/api';
import { Button, cn } from '@oxneer/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useMissedSteps } from '../_hooks/useMissedSteps';
import { addressOfOpenedStep } from '../_hooks/useOpenedParticipant';
import { missedTextOf } from '../_lib/act-for-participant';
import { noticeClasses } from './Notice';

interface MissedStepsNoticeProps {
  auction: Auction;
  /** The viewer is offered the People tab, where the step is decided on. */
  canOpenStep: boolean;
}

/**
 * Says on every tab of the view that a winner missed a step: the auctioneers are emailed once
 * and never reminded, so the view keeps it in sight until someone decides.
 */
export function MissedStepsNotice({ auction, canOpenStep }: MissedStepsNoticeProps) {
  const viewPath = usePathname();
  const missedSteps = useMissedSteps(auction);
  if (missedSteps.length === 0) return null;

  return (
    <ul data-slot="missed-steps" className="space-y-2">
      {missedSteps.map((step) => (
        <li
          key={`${step.participantId}:${step.stepId}`}
          className={cn(
            noticeClasses('destructive', 'page'),
            'flex flex-wrap items-center justify-between gap-x-4 gap-y-2',
          )}
        >
          <span role="status">{missedTextOf(auction, step.name)}</span>
          {canOpenStep && (
            <Button asChild variant="outline" size="sm">
              <Link
                href={addressOfOpenedStep(viewPath, step.participantId, step.stepId)}
                scroll={false}
              >
                Open the step
              </Link>
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
