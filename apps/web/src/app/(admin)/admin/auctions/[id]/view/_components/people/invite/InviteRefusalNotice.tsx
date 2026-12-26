import { Clock, Info, Loader2 } from 'lucide-react';
import { Button, cn } from '@oxneer/ui';

import type { InviteRefusal } from '../../../_lib/invite';

interface InviteRefusalNoticeProps {
  refusal: InviteRefusal;
  onSendAnyway: () => void;
  isSending: boolean;
}

/**
 * Why the invitation was not sent. One that was sent less than five minutes ago is no failure:
 * the notice offers to send it anyway.
 */
export function InviteRefusalNotice({
  refusal,
  onSendAnyway,
  isSending,
}: InviteRefusalNoticeProps) {
  const offersToSendAnyway = refusal.kind === 'send-anyway';
  const Icon = offersToSendAnyway ? Clock : Info;

  return (
    <div
      role="alert"
      data-slot="invite-refusal"
      data-kind={refusal.kind}
      className={cn(
        'flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm',
        offersToSendAnyway
          ? 'border-warning/40 bg-warning/10 text-foreground'
          : 'border-border bg-muted/40 text-foreground',
      )}
    >
      <Icon
        className={cn('mt-0.5 h-4 w-4 shrink-0', offersToSendAnyway ? 'text-warning' : 'text-info')}
        aria-hidden
      />
      <div className="flex min-w-0 flex-col items-start gap-2.5">
        <p>{refusal.text}</p>
        {offersToSendAnyway && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSendAnyway}
            disabled={isSending}
          >
            {isSending && <Loader2 className="animate-spin" aria-hidden />}
            Send anyway
          </Button>
        )}
      </div>
    </div>
  );
}
