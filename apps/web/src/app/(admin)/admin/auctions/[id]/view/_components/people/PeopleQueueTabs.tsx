'use client';

import { Tabs, TabsList, TabsTrigger } from '@oxneer/ui';

import { TabCount } from '@/components/common/admin/TabCount';

import type { QueueCounts } from '../../_hooks/usePeopleTable';
import { QUEUES, type QueueId } from '../../_lib/people-filters';

interface PeopleQueueTabsProps {
  /** null when the step states chosen stand for neither tab. */
  value: QueueId | null;
  counts: QueueCounts;
  onChange: (queue: QueueId) => void;
}

/** Everyone, and the queue of submissions that wait for the auctioneer, each with its count. */
export function PeopleQueueTabs({ value, counts, onChange }: PeopleQueueTabsProps) {
  return (
    <Tabs value={value ?? ''} onValueChange={(queue) => onChange(queue as QueueId)}>
      <div className="-mx-1 overflow-x-auto px-1">
        <TabsList className="h-10" aria-label="Participants to show">
          {QUEUES.map((queue) => (
            <TabsTrigger key={queue.id} value={queue.id} className="group gap-2">
              {queue.label}
              <TabCount n={counts[queue.id]} />
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
    </Tabs>
  );
}
