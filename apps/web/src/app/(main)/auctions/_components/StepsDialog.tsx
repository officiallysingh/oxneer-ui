'use client';

import type { Step } from '@oxneer/api';
import type { AuctionWorkflowStep } from '@oxneer/api/legacy';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@oxneer/ui';

import { WorkflowWizard } from './WorkflowWizard';

interface StepsDialogProps {
  auctionId: string;
  steps: readonly Step[];
  open: boolean;
  /** The person is done with the dialog; what they did is read again by the page. */
  onClose: () => void;
}

/** The steps before the auction, to work on one at a time. */
export function StepsDialog({ auctionId, steps, open, onClose }: StepsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="flex max-h-[90vh] max-w-3xl flex-col overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b border-border px-6 py-4">
          <DialogTitle className="text-base">Steps to take part</DialogTitle>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-auto">
          <WorkflowWizard
            auctionId={auctionId}
            // The wizard still reads the steps in the earlier client's types; T40-07 rebuilds it
            // on the backend's own, and this is the one place the two meet until then.
            workflow={steps as unknown as AuctionWorkflowStep[]}
            onClose={onClose}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
