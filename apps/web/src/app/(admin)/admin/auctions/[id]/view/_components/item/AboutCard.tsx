import { FileText } from 'lucide-react';
import type { Auction } from '@oxneer/api';

import { Pill } from '@/components/common/admin/Pill';
import { DetailRow } from '@/components/common/admin/SectionCard';

import { ViewCard } from '../ViewCard';

/** How the auction is described and filed: what a visitor reads first, and where they find it. */
export function AboutCard({ auction }: { auction: Auction }) {
  const filedUnder = [...auction.categories, ...auction.subCategories].map((one) => one.name);
  const tags = auction.tags ?? [];

  return (
    <ViewCard title="About" icon={FileText}>
      <p className="whitespace-pre-line px-4 py-3 text-sm text-foreground [overflow-wrap:anywhere]">
        {auction.description || (
          <span className="text-muted-foreground">This auction has no description.</span>
        )}
      </p>
      {auction.referenceId && <DetailRow label="Reference">{auction.referenceId}</DetailRow>}
      {filedUnder.length > 0 && (
        <DetailRow label="Filed under">
          <span className="flex flex-wrap justify-end gap-1.5">
            {filedUnder.map((name) => (
              <Pill key={name} tone="muted">
                {name}
              </Pill>
            ))}
          </span>
        </DetailRow>
      )}
      {tags.length > 0 && (
        <DetailRow label="Tags">
          <span className="flex flex-wrap justify-end gap-1.5">
            {tags.map((tag) => (
              <Pill key={tag} tone="outline">
                {tag}
              </Pill>
            ))}
          </span>
        </DetailRow>
      )}
    </ViewCard>
  );
}
