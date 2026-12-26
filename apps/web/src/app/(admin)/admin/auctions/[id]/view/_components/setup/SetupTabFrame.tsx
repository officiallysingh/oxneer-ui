import type { ReactNode } from 'react';
import {
  CalendarClock,
  ClipboardCheck,
  Gavel,
  Info,
  ListChecks,
  ShieldCheck,
  TimerReset,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Card, Skeleton } from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { ProblemState } from '@/components/common/admin/ProblemState';

import type { SetupTabState } from '../../_hooks/useSetupTab';
import type { SetupSection } from '../../_lib/setup-tabs';
import { ViewCard } from '../ViewCard';
import { SetupEntryItem } from './SetupEntryItem';
import { noticeClasses } from '../Notice';

const SECTION_ICON: Record<string, LucideIcon> = {
  basics: Info,
  reserve: ShieldCheck,
  'offer-rules': Gavel,
  closing: TimerReset,
  participation: Users,
  award: Trophy,
  dates: CalendarClock,
  before: ListChecks,
  after: ClipboardCheck,
};

function SectionCard({ section }: { section: SetupSection }) {
  return (
    <ViewCard title={section.title} icon={SECTION_ICON[section.key] ?? Info}>
      <ul aria-label={section.title} className="divide-y divide-border/40">
        {section.entries.map((entry) => (
          <SetupEntryItem key={entry.key} entry={entry} />
        ))}
      </ul>
    </ViewCard>
  );
}

/** What the platform still finds missing, while the setup can be changed. */
function NotComplete({ missing }: { missing: string[] }) {
  return (
    <section
      data-slot="setup-not-complete"
      aria-label="What is missing before the auction can be published"
      className={noticeClasses('warning', 'page')}
    >
      <h2 className="font-semibold">This setup is not complete yet</h2>
      <p className="mt-0.5 text-[13px] text-muted-foreground">
        Before the auction can be published:
      </p>
      <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
        {missing.map((finding) => (
          <li key={finding}>{finding}</li>
        ))}
      </ul>
    </section>
  );
}

/** Two cards of the right size, while the setup is on its way. */
function SetupTabSkeleton() {
  return (
    <div
      role="status"
      aria-label="Reading the setup"
      className="grid items-start gap-4 lg:grid-cols-2"
    >
      {[4, 3].map((rows) => (
        <Card key={rows} className="space-y-3 rounded-none p-4 shadow-none">
          <Skeleton className="h-5 w-40" />
          {Array.from({ length: rows }, (_, index) => (
            <Skeleton key={index} className="h-9" />
          ))}
        </Card>
      ))}
    </div>
  );
}

interface SetupTabFrameProps {
  slot: string;
  setup: SetupTabState;
  /** Said when the platform's summary has nothing for this tab. */
  nothingYet: string;
  /** What the tab shows besides the summary's sentences, before them: the item itself. */
  lead?: ReactNode;
}

/**
 * A tab written from the setup summary: its sections as cards, each sentence the platform's own.
 * While the summary is read it shows the cards' places; a read that fails says so.
 */
export function SetupTabFrame({ slot, setup, nothingYet, lead }: SetupTabFrameProps) {
  if (setup.problem) {
    return (
      <ProblemState
        problem={setup.problem}
        what="setup of this auction"
        onRetry={setup.readAgain}
      />
    );
  }

  return (
    <div data-slot={slot} className="space-y-4">
      {setup.isStale && (
        <ErrorAlert message="The setup could not be read again. It shows what was read last." />
      )}
      {setup.missing.length > 0 && <NotComplete missing={setup.missing} />}
      {setup.isLoading ? (
        <SetupTabSkeleton />
      ) : (
        // Columns, not a grid: a short card beside a long one leaves no hole under it.
        <div className="gap-4 space-y-4 lg:columns-2 [&>*]:break-inside-avoid">
          {lead}
          {setup.sections.map((section) => (
            <SectionCard key={section.key} section={section} />
          ))}
          {setup.sections.length === 0 && !lead && (
            <p className="border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
              {nothingYet}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
