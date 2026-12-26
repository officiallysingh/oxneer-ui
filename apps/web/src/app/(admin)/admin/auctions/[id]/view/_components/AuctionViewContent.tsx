'use client';

import type { Auction } from '@oxneer/api';
import { Tabs, TabsContent } from '@oxneer/ui';

import ErrorAlert from '@/components/common/admin/ErrorAlert';
import { useSession } from '@/hooks/useSession';

import { useAuctionViewActions } from '../_hooks/useAuctionViewActions';
import { useParticipantsFollowStatus } from '../_hooks/useParticipantsFollowStatus';
import { useViewTab } from '../_hooks/useViewTab';
import { auctionViewActions } from '../_lib/auction-view-actions';
import { offeredTabs, whyNoLinkedStep, type ViewTab } from '../_lib/stage';
import { AuctionViewActionsBar } from './AuctionViewActionsBar';
import { AuctionViewDialogs } from './AuctionViewDialogs';
import { AuctionViewHeader } from './AuctionViewHeader';
import { AuctionViewTabs } from './AuctionViewTabs';
import { HistoryTab } from './history/HistoryTab';
import { ItemTab } from './item/ItemTab';
import { MissedStepsNotice } from './MissedStepsNotice';
import { OverviewTab } from './overview/OverviewTab';
import { PeopleTab } from './people/PeopleTab';
import { RulesTab } from './rules/RulesTab';
import { StepsTab } from './steps/StepsTab';
import { Notice } from './Notice';

interface AuctionViewContentProps {
  auction: Auction;
  /** The last read failed: what shows is what was read before. */
  isStale: boolean;
  /** The viewer deleted the auction: there is nothing left to show. */
  onDeleted: () => void;
}

/** What a tab holds. */
function TabContent({ tab, auction }: { tab: ViewTab; auction: Auction }) {
  switch (tab) {
    case 'overview':
      return <OverviewTab auction={auction} />;
    case 'item':
      return <ItemTab auction={auction} />;
    case 'rules':
      return <RulesTab auction={auction} />;
    case 'steps':
      return <StepsTab auction={auction} />;
    case 'people':
      return <PeopleTab auction={auction} />;
    case 'history':
      return <HistoryTab auction={auction} />;
  }
}

/** The view of an auction that was read: its header, its tabs and what each tab holds. */
export function AuctionViewContent({ auction, isStale, onDeleted }: AuctionViewContentProps) {
  const { viewer } = useSession();
  const tabs = offeredTabs(auction, viewer);
  const { tab, setTab, namesParticipant } = useViewTab(tabs);
  const whyNoStep = namesParticipant ? whyNoLinkedStep(auction, viewer) : null;
  const actions = useAuctionViewActions(auction, onDeleted);
  useParticipantsFollowStatus(auction);
  const offeredActions = auctionViewActions(auction, viewer);
  const canCancel = offeredActions.some((state) => state.action === 'cancel' && state.enabled);

  return (
    <Tabs value={tab} onValueChange={setTab} className="space-y-4 pb-12">
      <AuctionViewHeader
        auction={auction}
        actions={
          <AuctionViewActionsBar
            auctionId={auction.id}
            actions={offeredActions}
            onCancel={actions.askToCancel}
            onDelete={actions.askToDelete}
            busy={actions.isBusy}
          />
        }
        tabs={<AuctionViewTabs tabs={tabs} active={tab} />}
      />

      {isStale && (
        <ErrorAlert message="The auction could not be read again. It shows what was read last." />
      )}

      {whyNoStep && (
        <Notice role="status" data-slot="linked-step-not-shown" tone="muted" level="page">
          {whyNoStep}
        </Notice>
      )}

      <MissedStepsNotice auction={auction} canOpenStep={tabs.includes('people')} />

      {tabs.map((offered) => (
        <TabsContent key={offered} value={offered} className="mt-0">
          <TabContent tab={offered} auction={auction} />
        </TabsContent>
      ))}

      <AuctionViewDialogs auction={auction} canCancel={canCancel} actions={actions} />
    </Tabs>
  );
}
