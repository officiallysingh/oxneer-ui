import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { SavedLine as SavedLineRead } from '../../../../_hooks/useSavedLine';
import {
  InlineEditor,
  SAVED_LINE_BEING_READ,
  SAVED_LINE_NOT_READ,
  SavedLine,
  SavedLineText,
} from '../InlineEditor';

const mockRelease = jest.fn();
const mockWizard = { holdEditorOpen: jest.fn(() => mockRelease) };
jest.mock('../../../../_context/AuctionWizardContext', () => ({
  useAuctionWizard: () => mockWizard,
}));
// What the setup summary says of the saved rule: its line, or that it is on its way, or nothing.
const READ: SavedLineRead = { line: 'At least 3 participants', isBeingRead: false };
let mockSavedLine: SavedLineRead = READ;
jest.mock('../../../../_hooks/useSavedLine', () => ({ useSavedLine: () => mockSavedLine }));

/** A saved line with its editor, as the rows of the setup show them. */
function Row() {
  const [isEditing, setIsEditing] = useState(false);
  if (!isEditing) {
    return (
      <SavedLine id="p1">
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

beforeEach(() => {
  jest.clearAllMocks();
  mockSavedLine = READ;
});

describe('the line of a saved rule', () => {
  test('is the platform’s, with what can be done with the rule at its end', () => {
    render(<Row />);

    expect(screen.getByText('At least 3 participants')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change' })).toBeInTheDocument();
  });

  test('waits for the summary while it is read, and is not said in other words meanwhile', () => {
    mockSavedLine = { line: null, isBeingRead: true };
    render(<SavedLineText id="p1" />);

    expect(screen.getByRole('status', { name: SAVED_LINE_BEING_READ })).toBeInTheDocument();
    expect(screen.queryByText(SAVED_LINE_NOT_READ)).not.toBeInTheDocument();
  });

  test('says so where the summary could not be read: the rule can still be opened and changed', () => {
    mockSavedLine = { line: null, isBeingRead: false };
    render(<Row />);

    expect(screen.getByText(SAVED_LINE_NOT_READ)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change' })).toBeInTheDocument();
  });
});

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
