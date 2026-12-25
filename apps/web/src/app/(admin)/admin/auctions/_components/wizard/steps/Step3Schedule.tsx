'use client';

import { useScheduleScreen } from '../../../_context';
import { ScheduleTimes } from '../schedule/ScheduleTimes';
import { SavedSoftClose } from '../schedule/SavedSoftClose';
import { SoftCloseToSet } from '../schedule/SoftCloseToSet';

/**
 * The soft close's part of the screen. With the first save it is set as a part of the schedule;
 * from then on, or where the auction holds one already, it is a saved item of its own. An
 * auction that is not open is shown none, unless one was left behind on it.
 */
function SoftClose() {
  const { isSet, softCloseOffer, savedSoftClose } = useScheduleScreen();
  const isForThisAuction = softCloseOffer !== 'not-for-mechanism';

  if (savedSoftClose) return <SavedSoftClose />;
  if (!isForThisAuction) return null;
  return isSet ? <SavedSoftClose /> : <SoftCloseToSet />;
}

/**
 * Setup screen 3: when the auction starts and how it ends. Not set yet, one save sets the
 * schedule with the soft close of an open auction; once set, a save reschedules what changed,
 * and the soft close is changed on its own.
 */
export function Step3Schedule() {
  return (
    <div className="space-y-3">
      <ScheduleTimes />
      <SoftClose />
    </div>
  );
}
