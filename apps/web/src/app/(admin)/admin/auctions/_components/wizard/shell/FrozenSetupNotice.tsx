'use client';

import type { ComponentProps } from 'react';
import Link from 'next/link';
import { ArrowRight, Lock } from 'lucide-react';
import { Button, cn } from '@oxneer/ui';

import { statusLabelOf } from '@/lib/auction/status';

import type { AuctionSetup } from '../../../_context';
import { wayOnOf } from '../../../_lib/wizard/review';
import { frozenNote } from '../../../_lib/wizard/setupMarks';

/**
 * The setup is read-only from the publishing on: said above every setup screen and as the
 * review's headline, with the way on. The auction is run at its own page, and an auction by
 * invitation needs its invitations first.
 */
export function FrozenSetupNotice({
  setup,
  className,
  ...props
}: { setup: AuctionSetup } & ComponentProps<'div'>) {
  const wayOn = wayOnOf(setup.auctionId, setup.auction);
  return (
    <div
      role="status"
      data-slot="setup-frozen-notice"
      className={cn(
        'flex flex-wrap items-center gap-3 rounded-none border border-border bg-muted/50 px-3 py-2.5',
        className,
      )}
      {...props}
    >
      <Lock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <p className="min-w-0 flex-1 text-xs leading-snug text-foreground">
        {frozenNote(setup.status, statusLabelOf(setup.auction.status))}
      </p>
      <Button size="sm" asChild>
        <Link href={wayOn.path}>
          {wayOn.label}
          <ArrowRight aria-hidden />
        </Link>
      </Button>
    </div>
  );
}
