import {
  getAuction,
  getSetupSummary,
  previewPolicy,
  previewStep,
  type AuctionPolicyInput,
  type WorkflowStepInput,
} from '@oxneer/api';
import { act, fireEvent, screen } from '@testing-library/react';
import { useState, type ReactElement } from 'react';

import { AuctionSetupProvider, NewAuctionSetupProvider } from '../../../../_context';
import {
  auctionIn,
  newQueryClient,
  refused,
  renderOnPage,
} from '../../../../testing/auction-testing';
import { PolicyDescription, StepDescription } from '../LiveDescription';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
  previewPolicy: jest.fn(),
  previewStep: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const policyPreview = jest.mocked(previewPolicy);
const stepPreview = jest.mocked(previewStep);

const DRAFT = { ...auctionIn('DRAFT'), id: 'a1' };
const softClose = (minutes: number): AuctionPolicyInput => ({
  type: 'SOFT_CLOSE_POLICY',
  reference: 'FROM_AUCTION_END_TIME',
  duration: `PT${minutes}M`,
  limit: 3,
});
const SOFT_CLOSE_SAID = {
  'Soft Close Policy': {
    result: 'Auction extends up to 3 times by 5 Minutes for last moment Bid protection',
    description:
      'For example if someone places a Bid with 5 Minutes or less left before the Auction end time, the Auction end time is extended by 5 Minutes to allow other participants to compete',
  },
};
const BANK_DETAILS: WorkflowStepInput = {
  type: 'BANK_DETAIL_FORM_STEP',
  phase: 'POST_AUCTION',
  name: 'Bank details',
  mandatory: true,
  deadline: 'PT48H',
};

const description = () => screen.queryByRole('status', { name: 'The platform’s description' });

/** Lets the typing settle, and then the answer that was asked for arrive. */
async function settle() {
  for (const wait of [500, 0]) {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(wait);
    });
  }
}

function showForAuction(content: ReactElement) {
  const opened = { data: DRAFT, etag: '"1"' };
  jest.mocked(getAuction).mockResolvedValue(opened);
  jest.mocked(getSetupSummary).mockResolvedValue({} as never);
  renderOnPage(
    newQueryClient(),
    <AuctionSetupProvider opened={opened}>{content}</AuctionSetupProvider>,
  );
}

/** An editor of a soft close, as far as its description goes: its minutes, and what they come to. */
function SoftCloseBeingEdited({ startMinutes }: { startMinutes: number }) {
  const [minutes, setMinutes] = useState(startMinutes);
  return (
    <>
      <input
        aria-label="Minutes"
        type="number"
        value={minutes}
        onChange={(event) => setMinutes(Number(event.target.value))}
      />
      <PolicyDescription policy={softClose(minutes)} />
    </>
  );
}

const typeMinutes = (minutes: number) =>
  fireEvent.change(screen.getByLabelText('Minutes'), { target: { value: String(minutes) } });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  policyPreview.mockResolvedValue(SOFT_CLOSE_SAID);
});
afterEach(() => {
  jest.useRealTimers();
});

describe('the platform’s description of a rule being edited', () => {
  test('is asked for the policy as it would be saved, and shown with its one line and its full text', async () => {
    showForAuction(<PolicyDescription policy={softClose(5)} />);
    await settle();

    expect(policyPreview).toHaveBeenCalledTimes(1);
    expect(policyPreview).toHaveBeenCalledWith(expect.anything(), 'a1', softClose(5));
    expect(description()).toHaveTextContent(
      'Auction extends up to 3 times by 5 Minutes for last moment Bid protection',
    );
    expect(description()).toHaveTextContent('For example if someone places a Bid with 5 Minutes');
  });

  test('what the editor opens with is described at once; what is typed, only once it has settled', async () => {
    showForAuction(<SoftCloseBeingEdited startMinutes={1} />);
    expect(policyPreview).toHaveBeenCalledTimes(1);
    expect(policyPreview).toHaveBeenLastCalledWith(expect.anything(), 'a1', softClose(1));

    for (const minutes of [15, 5]) {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(100);
        typeMinutes(minutes);
      });
    }
    expect(policyPreview).toHaveBeenCalledTimes(1);

    await settle();

    // The 15 minutes typed on the way were never asked about.
    expect(policyPreview).toHaveBeenCalledTimes(2);
    expect(policyPreview).toHaveBeenLastCalledWith(expect.anything(), 'a1', softClose(5));
  });

  test('values typed back to what was described are not asked about again', async () => {
    showForAuction(<SoftCloseBeingEdited startMinutes={5} />);
    await settle();

    typeMinutes(6);
    typeMinutes(5);
    await settle();

    expect(policyPreview).toHaveBeenCalledTimes(1);
  });

  test('says nothing of values the backend refuses: the form says what is wrong with them', async () => {
    showForAuction(<SoftCloseBeingEdited startMinutes={5} />);
    await settle();
    expect(description()).toBeInTheDocument();

    policyPreview.mockRejectedValue(
      refused(400, 'method-argument-not-valid-exception', 'Request validation failed', [
        {
          code: '400',
          message: 'A soft close must add at least 1 minute',
          details: 'Invalid value for property extensionAtLeastAMinute',
        },
      ]),
    );
    typeMinutes(0);
    await settle();

    expect(description()).not.toBeInTheDocument();
    expect(screen.queryByText('A soft close must add at least 1 minute')).not.toBeInTheDocument();
  });

  test('is not asked for when there is no rule to describe', async () => {
    showForAuction(<PolicyDescription policy={null} />);
    await settle();

    expect(policyPreview).not.toHaveBeenCalled();
    expect(description()).not.toBeInTheDocument();
  });

  test('is not asked for before the auction is created: there is nothing to describe it in', async () => {
    renderOnPage(
      newQueryClient(),
      <NewAuctionSetupProvider>
        <PolicyDescription policy={softClose(5)} />
      </NewAuctionSetupProvider>,
    );
    await settle();

    expect(policyPreview).not.toHaveBeenCalled();
    expect(description()).not.toBeInTheDocument();
  });

  test('of a policy with a name of its own is the one under that name', async () => {
    policyPreview.mockResolvedValue({
      'Award confirmation': {
        result: 'Auctioneer confirms or rejects the award within 2 Days of the close',
        description: 'The winner found at the close is awarded only once the auctioneer confirms.',
      },
    });
    showForAuction(
      <PolicyDescription
        policy={{
          type: 'AWARD_CONFIRMATION_POLICY',
          name: 'Award confirmation',
          confirmWithin: 'PT48H',
          onLapse: 'AWARD',
        }}
      />,
    );
    await settle();

    expect(description()).toHaveTextContent(
      'Auctioneer confirms or rejects the award within 2 Days of the close',
    );
  });
});

describe('the platform’s description of a step being edited', () => {
  test('is asked for the step as it would be saved, and shown', async () => {
    stepPreview.mockResolvedValue({
      result: 'Bank details',
      description: 'Required to receive refundable payments',
    });
    showForAuction(<StepDescription step={BANK_DETAILS} />);
    await settle();

    expect(stepPreview).toHaveBeenCalledTimes(1);
    expect(stepPreview).toHaveBeenCalledWith(expect.anything(), 'a1', BANK_DETAILS);
    expect(description()).toHaveTextContent('Bank details');
    expect(description()).toHaveTextContent('Required to receive refundable payments');
  });
});
