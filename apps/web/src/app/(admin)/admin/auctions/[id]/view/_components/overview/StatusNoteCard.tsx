import { AlertTriangle, Ban, Info } from 'lucide-react';
import { cn } from '@oxneer/ui';

import { DateTime } from '@/components/common/DateTime';

import type { StatusNote } from '../../_lib/overview';

const LOOK: Record<StatusNote['tone'], { box: string; icon: string; Icon: React.ElementType }> = {
  warning: { box: 'border-warning/40 bg-warning/10', icon: 'text-warning', Icon: AlertTriangle },
  destructive: {
    box: 'border-destructive/30 bg-destructive/10',
    icon: 'text-destructive',
    Icon: Ban,
  },
  muted: { box: 'border-border bg-muted/40', icon: 'text-muted-foreground', Icon: Info },
};

interface StatusNoteCardProps {
  note: StatusNote;
  /** The auction's own zone: a time to decide by matters on the auction's clock. */
  auctionZone?: string;
}

/**
 * What the auction's status carries, above everything else of the overview: why it was cancelled
 * or failed, until when its award can be decided, which step its winner missed.
 */
export function StatusNoteCard({ note, auctionZone }: StatusNoteCardProps) {
  const { box, icon, Icon } = LOOK[note.tone];

  return (
    <section
      data-slot="status-note"
      data-tone={note.tone}
      aria-label="What the status says"
      className={cn('flex items-start gap-3 border px-4 py-3.5', box)}
    >
      <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', icon)} aria-hidden />
      <div className="min-w-0 space-y-1.5 text-sm text-foreground">
        <h2 className="font-display text-base font-semibold">{note.title}</h2>
        {note.dueAt && (
          <p>
            Decide by{' '}
            <DateTime value={note.dueAt} auctionZone={auctionZone} className="font-medium" />
          </p>
        )}
        {note.text && <p className="text-muted-foreground">{note.text}</p>}
        {note.quote && (
          <figure className="pt-1">
            <figcaption className="text-xs text-muted-foreground">{note.quote.label}</figcaption>
            <blockquote className="mt-1 whitespace-pre-line border-l-2 border-border pl-3 text-foreground [overflow-wrap:anywhere]">
              {note.quote.text}
            </blockquote>
          </figure>
        )}
      </div>
    </section>
  );
}
