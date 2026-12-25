'use client';

import { useId, useState } from 'react';
import type { AuctionSetupSummary } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, AlertTriangle, Loader2, Lock } from 'lucide-react';
import { Button, Skeleton, Switch, cn } from '@oxneer/ui';

import { Pill, type PillTone } from '@/components/common/admin/Pill';
import { statusLabelOf } from '@/lib/auction/status';

import { useAuctionSetup, type AuctionSetup } from '../../../_context';
import { auctionSetupQueries } from '../../../_hooks/auctionSetupQueries';
import {
  isByInvitation,
  reviewHeadlineOf,
  reviewScreensOf,
  type ReviewScreen,
} from '../../../_lib/wizard/review';
import { frozenNote, markText, type SetupMarkTone } from '../../../_lib/wizard/setupMarks';
import { SETUP_STEP_NAMES, type WizardStepId } from '../../../_lib/wizard/steps';
import { FindingList } from '../shell/SetupFindings';
import { DescribedText } from '../ui/LiveDescription';
import { ReadProblem } from '../ui/ReadProblem';
import { WizardSection } from '../ui/wizard-ui';

const HEADLINE = 'Whether the auction can be published';
const FULL_DESCRIPTIONS = 'Show full descriptions';
const INVITATIONS: WizardStepId = 7;

const PILL_OF: Record<SetupMarkTone, PillTone> = {
  done: 'success',
  fix: 'destructive',
  todo: 'muted',
};

type OpenScreen = (screen: WizardStepId) => void;

/** A published auction: nothing can be changed, and a private one is ready for its invitations. */
function FrozenHeadline({
  setup,
  onOpenScreen,
}: {
  setup: AuctionSetup;
  onOpenScreen: OpenScreen;
}) {
  return (
    <div
      role="status"
      aria-label={HEADLINE}
      className="flex flex-wrap items-center gap-3 rounded-none border border-border bg-muted/50 px-3 py-2.5"
    >
      <Lock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <p className="min-w-0 flex-1 text-xs leading-snug text-foreground">
        {frozenNote(setup.status, statusLabelOf(setup.auction.status))}
      </p>
      {isByInvitation(setup.auction) && (
        <Button type="button" size="sm" onClick={() => onOpenScreen(INVITATIONS)}>
          Invite participants
        </Button>
      )}
    </div>
  );
}

/** Whether the auction can be published, and how much stands in the way: the summary's verdict. */
function Headline({ summary }: { summary: AuctionSetupSummary }) {
  const { ready, title, text } = reviewHeadlineOf(summary);
  return (
    <div
      role="status"
      aria-label={HEADLINE}
      className={cn(
        'rounded-none border px-3 py-2.5',
        ready ? 'border-success/30 bg-success/10' : 'border-destructive/30 bg-destructive/10',
      )}
    >
      <p className={cn('text-xs font-semibold', ready ? 'text-success' : 'text-destructive')}>
        {title}
      </p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{text}</p>
    </div>
  );
}

/** One setup screen as the summary says it: its mark, what it lacks, and its sentences. */
function ScreenReview({
  screen,
  frozen,
  onOpen,
}: {
  screen: ReviewScreen;
  /** The setup can no longer be changed: nothing is missing any more, and the screen is only looked at. */
  frozen: boolean;
  onOpen: () => void;
}) {
  const { title, mark, missing, warnings, points, descriptions } = screen;
  const open = frozen ? 'View' : 'Edit';
  const saysNothing = points.length === 0 && descriptions.length === 0;

  return (
    <WizardSection
      title={title}
      actions={
        <>
          {!frozen && <Pill tone={PILL_OF[mark.tone]}>{markText(mark)}</Pill>}
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`${open} ${title}`}
            onClick={onOpen}
            className="ml-auto h-7 px-3 text-xs"
          >
            {open}
          </Button>
        </>
      }
    >
      <div className="space-y-3 px-4 py-3">
        {!frozen && (
          <>
            <FindingList
              title="Missing"
              findings={missing}
              icon={AlertCircle}
              className="text-destructive"
            />
            <FindingList
              title="Warnings"
              findings={warnings}
              icon={AlertTriangle}
              className="text-warning"
            />
          </>
        )}
        {saysNothing && (
          <p className="text-xs text-muted-foreground">Nothing is set on this screen yet.</p>
        )}
        {points.length > 0 && (
          <ul className="space-y-1.5">
            {points.map((point) => (
              <li key={point.key} className="text-xs leading-snug text-foreground">
                {point.isRuleOrStep ? (
                  // A rule or a step leads to the screen where it is edited. The text keeps the
                  // body colour: gold on a light card is too faint to read (design/contrast.md).
                  <Button
                    type="button"
                    variant="link"
                    onClick={onOpen}
                    className="h-auto justify-start p-0 text-left text-xs leading-snug font-normal whitespace-normal text-foreground underline decoration-muted-foreground/60 underline-offset-4 hover:decoration-foreground"
                  >
                    {point.text}
                  </Button>
                ) : (
                  point.text
                )}
              </li>
            ))}
          </ul>
        )}
        {descriptions.map((description) => (
          <div key={description.key} className="rounded-md bg-muted/50 px-3 py-2">
            <DescribedText described={description} />
          </div>
        ))}
      </div>
    </WizardSection>
  );
}

/** The five screens as blocks of the right size, while the summary is on its way. */
function ReviewSkeleton() {
  return (
    <div role="status" aria-label="Reading the setup" className="space-y-4">
      {SETUP_STEP_NAMES.map((name) => (
        <div key={name} className="rounded-none border border-border bg-card">
          <div className="border-b border-border px-4 py-2.5">
            <Skeleton className="h-4 w-40" />
          </div>
          <div className="space-y-2 px-4 py-3">
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * The whole setup at a glance (brief B6): per screen what the platform's setup summary says of
 * it, what it finds missing and its warnings, each with the way to the screen. "Show full
 * descriptions" reads the summary again with every rule's and step's evaluation, which then
 * stands in place of its short sentence. Every word shown is the platform's.
 */
export function SetupReview({ onOpenScreen }: { onOpenScreen: OpenScreen }) {
  const setup = useAuctionSetup();
  const switchId = useId();
  const [wantsFullDescriptions, setWantsFullDescriptions] = useState(false);
  const withDescriptions = useQuery({
    ...auctionSetupQueries.summaryWithDescriptions(setup.auctionId),
    enabled: wantsFullDescriptions,
  });

  const summary =
    wantsFullDescriptions && withDescriptions.data ? withDescriptions.data : setup.summary;

  if (!summary) {
    if (!setup.summaryFailed) return <ReviewSkeleton />;
    return (
      <ReadProblem
        message="The setup summary could not be read."
        onRetry={setup.readSummaryAgain}
      />
    );
  }

  return (
    <div className="space-y-4">
      {setup.frozen ? (
        <FrozenHeadline setup={setup} onOpenScreen={onOpenScreen} />
      ) : (
        <Headline summary={summary} />
      )}

      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <Switch
          id={switchId}
          checked={wantsFullDescriptions}
          onCheckedChange={setWantsFullDescriptions}
          aria-label={FULL_DESCRIPTIONS}
        />
        <label htmlFor={switchId} className="text-xs font-medium text-foreground">
          {FULL_DESCRIPTIONS}
        </label>
        <span className="text-[11px] text-muted-foreground">
          Each rule and step in the platform’s full words.
        </span>
        {wantsFullDescriptions && withDescriptions.isFetching && (
          <Loader2
            className="h-3.5 w-3.5 animate-spin text-muted-foreground"
            aria-label="Reading the full descriptions"
          />
        )}
      </div>
      {wantsFullDescriptions && withDescriptions.isError && (
        <ReadProblem
          message="The full descriptions could not be read."
          onRetry={() => void withDescriptions.refetch()}
        />
      )}

      {reviewScreensOf(summary).map((screen) => (
        <ScreenReview
          key={screen.screen}
          screen={screen}
          frozen={setup.frozen}
          onOpen={() => onOpenScreen(screen.screen)}
        />
      ))}
    </div>
  );
}
