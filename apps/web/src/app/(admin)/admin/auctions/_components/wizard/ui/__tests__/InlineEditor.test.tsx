import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { InlineEditor, SavedLine } from '../InlineEditor';

const mockRelease = jest.fn();
const mockWizard = { holdEditorOpen: jest.fn(() => mockRelease) };
jest.mock('../../../../_context/AuctionWizardContext', () => ({
  useAuctionWizard: () => mockWizard,
}));

/** A saved line with its editor, as the rows of the setup show them. */
function Row() {
  const [isEditing, setIsEditing] = useState(false);
  if (!isEditing) {
    return (
      <SavedLine text="At least 3 participants">
        <button type="button" onClick={() => setIsEditing(true)}>
          Change
        </button>
      </SavedLine>
    );
  }
  return (
    <InlineEditor
      label="Minimum of participants"
      saveLabel="Save"
      busy={false}
      problem={null}
      onSave={() => setIsEditing(false)}
      onCancel={() => setIsEditing(false)}
    >
      <input aria-label="Participants" />
    </InlineEditor>
  );
}

beforeEach(() => jest.clearAllMocks());

describe('a saved thing edited in its row', () => {
  test('the wizard knows the editor is open for as long as it is shown', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <Row />
      </div>,
    );
    expect(mockWizard.holdEditorOpen).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Change' }));
    expect(mockWizard.holdEditorOpen).toHaveBeenCalledTimes(1);
    expect(mockRelease).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  test('when the editor closes, the keyboard is back at the row and not at the top of the page', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <Row />
      </div>,
    );
    await user.click(screen.getByRole('button', { name: 'Change' }));

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByRole('button', { name: 'Change' })).toHaveFocus();
  });
});
