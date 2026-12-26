import type { ReactNode } from 'react';

import { SectionCard } from '@/components/common/admin/SectionCard';

interface OverviewCardProps {
  title: string;
  icon: React.ElementType;
  /** Beside the title: a count, a state. */
  aside?: ReactNode;
  children: ReactNode;
}

/**
 * A card of the overview. It stands directly on the page, so its corners are sharp
 * (design/DESIGN.md, "Radius"), and it is not clickable, so it does not lift on hover.
 */
export function OverviewCard({ title, icon, aside, children }: OverviewCardProps) {
  return (
    <SectionCard title={title} icon={icon} actions={aside} className="rounded-none hover:shadow-xs">
      {children}
    </SectionCard>
  );
}

/** A second line under a row's value, in the quiet tone: what moved a time, the rule behind it. */
export function RowNote({ children }: { children: ReactNode }) {
  return <span className="block text-xs font-normal text-muted-foreground">{children}</span>;
}
