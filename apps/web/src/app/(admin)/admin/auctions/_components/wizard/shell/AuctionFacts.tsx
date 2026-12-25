'use client';

import type { Auction } from '@oxneer/api';
import {
  ArrowDown,
  ArrowUp,
  Coins,
  EyeOff,
  Gavel,
  Globe,
  Lock,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@oxneer/ui';

import { frameFactsOf, type FrameFact, type FrameFactKey } from '../../../_lib/wizard/frame';

/** The icon of a kind of fact, where its value has none of its own. */
const ICON_OF_KIND: Record<FrameFactKey, LucideIcon> = {
  direction: ArrowUp,
  access: Globe,
  mechanism: Gavel,
  regional: Coins,
};

/** The icon of a value that says more than its kind. */
const ICON_OF_VALUE: Partial<Record<FrameFactKey, Record<string, LucideIcon>>> = {
  direction: { REVERSE: ArrowDown },
  access: { PRIVATE: Lock },
  mechanism: { CLOCKED: Timer, SEALED: EyeOff },
};

function Fact({ fact }: { fact: FrameFact }) {
  const Icon = ICON_OF_VALUE[fact.key]?.[fact.name] ?? ICON_OF_KIND[fact.key];
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <li
          tabIndex={0}
          aria-label={`${fact.label}: ${fact.value}`}
          className="flex h-6 w-6 cursor-default items-center justify-center rounded-md border border-border bg-muted/40 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Icon className="h-3.5 w-3.5" aria-hidden />
        </li>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-[240px] text-xs">
        <p className="font-semibold">
          {fact.label}: {fact.value}
        </p>
        {fact.detail && <p className="mt-0.5 text-muted-foreground">{fact.detail}</p>}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * What kind of auction this is, as icons: hover or focus one for its value in the platform's
 * label. Sits on the right of the Summary heading.
 */
export function AuctionFacts({ auction }: { auction: Auction }) {
  const facts = frameFactsOf(auction);
  if (facts.length === 0) return null;
  return (
    <ul aria-label="Auction facts" className="flex items-center gap-1">
      {facts.map((fact) => (
        <Fact key={fact.key} fact={fact} />
      ))}
    </ul>
  );
}
