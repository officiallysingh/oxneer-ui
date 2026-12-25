'use client';

import { useScheduleScreen } from '../../../_context';
import { ScheduleTimes } from '../schedule/ScheduleTimes';
import { SoftCloseAsSaved } from '../schedule/SoftCloseAsSaved';
import { SoftCloseToSet } from '../schedule/SoftCloseToSet';

/** The soft close's part of the screen: set with the first save, shown as saved afterwards. */
function SoftClose() {
  const { isSet, softCloseOffer, savedSoftClose } = useScheduleScreen();
  const isForThisAuction = softCloseOffer !== 'not-for-mechanism';

  if (isSet) return isForThisAuction || savedSoftClose ? <SoftCloseAsSaved /> : null;
  return isForThisAuction ? <SoftCloseToSet /> : null;
}

/**
 * Setup screen 3: when the auction starts and how it ends. Not set yet, one save sets the
 * schedule with the soft close of an open auction; once set, a save reschedules what changed.
 */
export function Step3Schedule() {
  return (
    <div className="space-y-3">
      <ScheduleTimes />
      <SoftClose />
    </div>
  );
}
