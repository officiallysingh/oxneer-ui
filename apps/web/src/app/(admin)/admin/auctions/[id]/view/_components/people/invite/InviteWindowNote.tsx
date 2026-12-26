import { DateTime } from '@/components/common/DateTime';

import type { InviteWindow } from '../../../_lib/invite';

/** Until when invitations go out, or since when they no longer do, in one line. */
export function InviteWindowNote({ window }: { window: InviteWindow }) {
  if (window.state === 'none') return null;

  return (
    <p
      data-slot="invite-window"
      data-state={window.state}
      className="text-[13px] text-muted-foreground"
    >
      <WindowSentence window={window} />
    </p>
  );
}

function WindowSentence({ window }: { window: Exclude<InviteWindow, { state: 'none' }> }) {
  if (window.state === 'open') {
    if (window.until === null) return null;
    const until = <DateTime value={new Date(window.until)} className="text-foreground" />;
    // Without the auction's steps only the entry's close is known: a step may be due earlier.
    return window.isExact ? <>Invite until {until}</> : <>People can enter until {until}</>;
  }

  const since = <DateTime value={new Date(window.since)} />;
  return window.why === 'step-due' ? (
    <>Invitations were sent until {since}, when the first mandatory step was due.</>
  ) : (
    <>This auction can no longer be entered: its entry closed at {since}.</>
  );
}
