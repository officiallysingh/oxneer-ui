'use client';

import type { SetupFinding } from '@oxneer/api';
import { AlertCircle, AlertTriangle, type LucideIcon } from 'lucide-react';
import { cn } from '@oxneer/ui';

import { useAuctionSetupIfCreated } from '../../../_context';
import { setupStepNameOf } from '../../../_lib/wizard/steps';
import { ReadProblem } from '../ui/ReadProblem';

interface FindingListProps {
  title: string;
  findings: SetupFinding[];
  icon: LucideIcon;
  className: string;
}

/** Findings of one kind under their heading, in the platform's sentences; nothing where there are none. */
export function FindingList({ title, findings, icon: Icon, className }: FindingListProps) {
  if (findings.length === 0) return null;
  return (
    <div>
      <h4 className={cn('flex items-center gap-1.5 text-xs font-semibold', className)}>
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {title}
      </h4>
      <ul className="mt-1.5 space-y-1 pl-5">
        {findings.map((finding, index) => (
          <li
            // One code comes once for each thing it is about (an unreachable auctioneer each).
            key={`${finding.code}-${index}`}
            className="list-disc text-xs leading-snug text-foreground marker:text-muted-foreground"
          >
            {finding.message}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * What the platform finds on one setup screen, in its own sentences: "Missing" blocks the
 * publishing, "Warnings" do not. It follows the setup summary, which is read again after every
 * save, so nothing here is worked out by the UI.
 */
export function SetupFindings({ step }: { step: number }) {
  const setup = useAuctionSetupIfCreated();
  const name = setupStepNameOf(step);
  if (!setup || !name || setup.frozen) return null;

  if (setup.summaryFailed) {
    return (
      <ReadProblem
        label="Findings on this screen"
        message="What is missing on this screen could not be read."
        onRetry={setup.readSummaryAgain}
      />
    );
  }

  const summary = setup.summary?.steps?.[name];
  const missing = summary?.missing ?? [];
  const warnings = summary?.warnings ?? [];
  if (missing.length === 0 && warnings.length === 0) return null;

  return (
    <section
      aria-label="Findings on this screen"
      data-slot="setup-findings"
      className="space-y-3 rounded-none border border-border bg-card px-4 py-3"
    >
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
    </section>
  );
}
