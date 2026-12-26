import type { Auction, Participant } from '@oxneer/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';

import { participantQueries } from '../../../../../_hooks/participantQueries';
import type { ActForParticipant } from '../../../../../_hooks/useActForParticipant';
import type { StepDetail } from '../../../../../_lib/participant-detail';
import { AnswersEntry } from '../AnswersEntry';

jest.mock('../../../../../_hooks/useStepForm', () => ({
  useStepForm: () => ({
    form: { values: {} },
    definitions: [],
    failedAnswers: null,
    failedDefinition: null,
  }),
}));
// The form's own fields are track 00's and upload through its file hooks; here only the dialog counts.
jest.mock('@/components/common/attributes/AttrForm', () => ({
  AttrForm: () => <div data-testid="form-fields" />,
  AttrFormSkeleton: () => null,
}));

const AUCTION = { id: 'a1' } as Auction;
const ASHA = { id: 'p1', name: 'Asha Rao' } as unknown as Participant;
const PROFILE = { stepId: 's2', name: 'Bidder profile', type: 'FORM_STEP' } as StepDetail;
const WORDS = {
  title: 'Fill in “Bidder profile”',
  description: 'For Asha Rao.',
  saveLabel: 'Save',
};

function renderEntry() {
  const queryClient = new QueryClient();
  const invalidated = jest.spyOn(queryClient, 'invalidateQueries');
  const acting = {
    close: jest.fn(),
    save: jest.fn(),
    refusal: null,
    isSaving: false,
  } as unknown as ActForParticipant;
  render(
    <QueryClientProvider client={queryClient}>
      <AnswersEntry
        auction={AUCTION}
        asked={{ action: 'complete', participant: ASHA, step: PROFILE }}
        words={WORDS}
        acting={acting}
      />
    </QueryClientProvider>,
  );
  return { invalidated, acting };
}

describe('AnswersEntry', () => {
  it('reads the step’s files again when it is left without saving: a file uploaded in it stays on the step', () => {
    const { invalidated, acting } = renderEntry();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(invalidated).toHaveBeenCalledWith({
      queryKey: participantQueries.stepFilesOf('a1', 'p1', 's2'),
    });
    expect(acting.close).toHaveBeenCalledTimes(1);
  });
});
