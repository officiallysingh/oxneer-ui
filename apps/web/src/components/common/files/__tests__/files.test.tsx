import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { filesOfAuction, problemOfAnswer, type StoredFile } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { TooltipProvider } from '@oxneer/ui';
import type { ReactElement } from 'react';

import { ACCEPTED_FILES, newUpload, refusalOf, type Upload } from '@/lib/files/uploads';

import { FileList, FileListSkeleton } from '../FileList';
import { FileUpload } from '../FileUpload';
import { Picture } from '../Picture';

jest.mock('@/lib/api', () => ({ API_URL: 'http://backend.test', api: {} }));

const AUCTION = '6b2cfa7872f8aec7728fedfe';
const place = filesOfAuction(AUCTION);
/** Two pictures of the listing, then the auction's own: a picture, a picture kept as a document, a PDF. */
const recordedFiles = recordedAnswer('197-files-list.json').body as StoredFile[];

function show(ui: ReactElement) {
  return render(<TooltipProvider>{ui}</TooltipProvider>);
}

function recordedRefusal(file: string) {
  const answer = recordedAnswer(file);
  return refusalOf(problemOfAnswer(answer.status, answer.body));
}

describe('Picture', () => {
  test('loads the address from the API as it comes, its version included', () => {
    render(
      <Picture address="/api/v1/users/me/profile-picture?v=6558c3" alt="Asha Rao" fallback="AR" />,
    );

    expect(screen.getByRole('img', { name: 'Asha Rao' })).toHaveAttribute(
      'src',
      'http://backend.test/api/v1/users/me/profile-picture?v=6558c3',
    );
  });

  test('is loaded only when it is seen', () => {
    render(<Picture address="/api/v1/x/picture" alt="Asha Rao" fallback="AR" />);

    expect(screen.getByRole('img')).toHaveAttribute('loading', 'lazy');
  });

  test.each([null, undefined, ''])('without an address (%p) shows the fallback', (address) => {
    render(<Picture address={address} alt="Asha Rao" fallback="AR" />);

    expect(screen.getByText('AR')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });

  test('shows the fallback when the address answers no picture', () => {
    render(<Picture address="/api/v1/users/7/profile-picture" alt="Asha Rao" fallback="AR" />);

    fireEvent.error(screen.getByRole('img'));

    expect(screen.getByText('AR')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });

  test('tries again when the address changes: a new picture has a new address', () => {
    const { rerender } = render(<Picture address="/picture?v=1" alt="Asha Rao" fallback="AR" />);
    fireEvent.error(screen.getByRole('img'));

    rerender(<Picture address="/picture?v=2" alt="Asha Rao" fallback="AR" />);

    expect(screen.getByRole('img')).toHaveAttribute('src', 'http://backend.test/picture?v=2');
  });
});

describe('FileList', () => {
  const rows = () => screen.getAllByRole('listitem');
  const rowOf = (name: string) => {
    const row = rows().find((candidate) => within(candidate).queryByText(name));
    if (!row) throw new Error(`No row for ${name}`);
    return within(row);
  };

  test('shows every recorded file by its name and by what the backend read it as', () => {
    show(<FileList files={recordedFiles} place={place} />);

    expect(rows()).toHaveLength(5);
    expect(rowOf('front.png').getByText('Picture · image/png')).toBeInTheDocument();
    expect(rowOf('brochure.pdf').getByText('Document · application/pdf')).toBeInTheDocument();
    // An image kept as a document is a document, whatever its media type says.
    expect(rowOf('certificate.png').getByText('Document · image/png')).toBeInTheDocument();
  });

  test('a picture is shown small from its content address; a document gets an icon', () => {
    show(<FileList files={recordedFiles} place={place} />);

    expect(rowOf('front.png').getByRole('presentation')).toHaveAttribute(
      'src',
      `http://backend.test/api/v1/auctions/${AUCTION}/blobs/6b2cfa7872f8aec7728fee05/download`,
    );
    expect(rowOf('certificate.png').queryByRole('presentation')).toBeNull();
    expect(rowOf('brochure.pdf').queryByRole('presentation')).toBeNull();
  });

  test('every file can be downloaded from the place, under its own name', () => {
    show(<FileList files={recordedFiles} place={place} />);

    const link = rowOf('brochure.pdf').getByRole('link', { name: 'Download brochure.pdf' });

    expect(link).toHaveAttribute(
      'href',
      `http://backend.test/api/v1/auctions/${AUCTION}/blobs/6b2cfa7872f8aec7728fee0d/download`,
    );
    expect(link).toHaveAttribute('download', 'brochure.pdf');
  });

  test('shows a size where the read carries one, and the screen’s note', () => {
    const terms = recordedAnswer('205-workflow-file.json').body as StoredFile;

    show(<FileList files={[terms]} place={place} noteOf={() => 'Terms'} />);

    expect(screen.getByText('Document · application/pdf · 595 B · Terms')).toBeInTheDocument();
  });

  test('without a say on deleting, the list is read-only', () => {
    show(<FileList files={recordedFiles} place={place} />);

    expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull();
  });

  test('offers delete only for the files the screen allows: the auction’s own', () => {
    show(
      <FileList
        files={recordedFiles}
        place={place}
        canDelete={(file) => file.classifier === 'AUCTION_FILE'}
        onDelete={jest.fn()}
      />,
    );

    const deletable = screen.getAllByRole('button', { name: /^Delete/ });

    expect(deletable.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Delete front.png',
      'Delete certificate.png',
      'Delete brochure.pdf',
    ]);
  });

  test('deletes only after the person confirmed, and names the file in the question', async () => {
    const user = userEvent.setup();
    const onDelete = jest.fn();
    show(
      <FileList files={recordedFiles} place={place} canDelete={() => true} onDelete={onDelete} />,
    );

    await user.click(screen.getByRole('button', { name: 'Delete brochure.pdf' }));
    const question = screen.getByRole('alertdialog');
    expect(within(question).getByText('Delete brochure.pdf?')).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();

    await user.click(within(question).getByRole('button', { name: 'Delete' }));

    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith(recordedFiles[4]);
  });

  test('a cancelled question deletes nothing', async () => {
    const user = userEvent.setup();
    const onDelete = jest.fn();
    show(
      <FileList files={recordedFiles} place={place} canDelete={() => true} onDelete={onDelete} />,
    );

    await user.click(screen.getByRole('button', { name: 'Delete front.png' }));
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }),
    );

    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  test('a file whose delete is on its way can’t be deleted twice', () => {
    show(
      <FileList
        files={recordedFiles}
        place={place}
        canDelete={() => true}
        onDelete={jest.fn()}
        deletingId="6b2cfa7872f8aec7728fee05"
      />,
    );

    expect(screen.getByRole('button', { name: 'Delete front.png' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete brochure.pdf' })).toBeEnabled();
  });

  test('says so when there are no files, in the screen’s words', () => {
    show(
      <FileList files={[]} place={place} emptyText="This auction has no files of its own yet." />,
    );

    expect(screen.getByText('This auction has no files of its own yet.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });

  test('the skeleton has as many rows as asked for, hidden from a screen reader', () => {
    const { container } = render(<FileListSkeleton rows={2} />);

    expect(container.querySelectorAll('li')).toHaveLength(2);
    expect(container.querySelector('ul')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('FileUpload', () => {
  const picture = new File(['p'], 'front.png', { type: 'image/png' });
  const brochure = new File(['b'], 'brochure.pdf', { type: 'application/pdf' });
  const handlers = () => ({ onPick: jest.fn(), onRetry: jest.fn(), onDismiss: jest.fn() });
  const fileInput = () => document.querySelector('input[type="file"]') as HTMLInputElement;

  test('says what is accepted, in the backend’s limits', () => {
    render(<FileUpload uploads={[]} {...handlers()} />);

    expect(screen.getByText(ACCEPTED_FILES)).toBeInTheDocument();
  });

  test('gives the picked files to the screen', async () => {
    const user = userEvent.setup();
    const on = handlers();
    render(<FileUpload uploads={[]} {...on} />);

    await user.upload(fileInput(), [picture, brochure]);

    expect(on.onPick).toHaveBeenCalledWith([picture, brochure], { asDocument: false });
  });

  test('the same file can be picked again after it was refused', async () => {
    const user = userEvent.setup();
    const on = handlers();
    render(<FileUpload uploads={[]} {...on} />);

    await user.upload(fileInput(), picture);
    await user.upload(fileInput(), picture);

    expect(on.onPick).toHaveBeenCalledTimes(2);
  });

  test('takes one file where the place holds one', async () => {
    const user = userEvent.setup();
    const on = handlers();
    render(<FileUpload uploads={[]} {...on} multiple={false} />);

    expect(screen.getByRole('button', { name: 'Choose a file' })).toBeInTheDocument();
    expect(fileInput().multiple).toBe(false);
    fireEvent.drop(screen.getByText('or drop it here').parentElement!, {
      dataTransfer: { files: [picture, brochure] },
    });
    await user.upload(fileInput(), picture);

    expect(on.onPick).toHaveBeenNthCalledWith(1, [picture], { asDocument: false });
  });

  test('takes dropped files', () => {
    const on = handlers();
    render(<FileUpload uploads={[]} {...on} />);

    fireEvent.drop(screen.getByText('or drop them here').parentElement!, {
      dataTransfer: { files: [brochure] },
    });

    expect(on.onPick).toHaveBeenCalledWith([brochure], { asDocument: false });
  });

  test('keeps pictures as documents only where that is offered and ticked', async () => {
    const user = userEvent.setup();
    const on = handlers();
    render(<FileUpload uploads={[]} {...on} offerAsDocument />);

    await user.click(screen.getByRole('checkbox', { name: 'Keep pictures as documents' }));
    await user.upload(fileInput(), picture);

    expect(on.onPick).toHaveBeenCalledWith([picture], { asDocument: true });
  });

  test('does not offer that by itself', () => {
    render(<FileUpload uploads={[]} {...handlers()} />);

    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  test('takes nothing while it is disabled, by the button or by a drop', () => {
    const on = handlers();
    render(<FileUpload uploads={[]} {...on} disabled />);

    fireEvent.drop(screen.getByText('or drop them here').parentElement!, {
      dataTransfer: { files: [brochure] },
    });

    expect(screen.getByRole('button', { name: 'Choose files' })).toBeDisabled();
    expect(fileInput()).toBeDisabled();
    expect(on.onPick).not.toHaveBeenCalled();
  });

  test('shows each file on its way: one uploading, the next waiting', () => {
    const uploading: Upload = { ...newUpload(picture, false), state: 'uploading' };
    const waiting = newUpload(brochure, false);

    render(<FileUpload uploads={[uploading, waiting]} {...handlers()} />);

    const rows = within(screen.getByRole('list', { name: 'Uploads' })).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('front.png1 B · Uploading…');
    expect(rows[1]).toHaveTextContent('brochure.pdf1 B · Waiting…');
  });

  test('a file over the limit shows the backend’s sentence, and no second try', () => {
    const refused: Upload = {
      ...newUpload(picture, false),
      state: 'refused',
      refusal: recordedRefusal('200-file-too-large.json'),
    };

    render(<FileUpload uploads={[refused]} {...handlers()} />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Uploaded file size 1471213B exceeds maximum allowed size 1048576B',
    );
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  test('a file of no accepted type shows the backend’s sentence and what is accepted', () => {
    const refused: Upload = {
      ...newUpload(new File(['x'], 'setup.exe'), false),
      state: 'refused',
      refusal: recordedRefusal('201-file-type-not-allowed.json'),
    };

    render(<FileUpload uploads={[refused]} {...handlers()} hint="Pictures only." />);

    const row = within(screen.getByRole('list', { name: 'Uploads' }));
    expect(row.getByRole('alert')).toHaveTextContent('Invalid Media Type application/x-msdownload');
    expect(row.getByText(ACCEPTED_FILES)).toBeInTheDocument();
  });

  test('a refused file can be dismissed, and tried again where that can help', async () => {
    const user = userEvent.setup();
    const on = handlers();
    const refused: Upload = {
      ...newUpload(picture, false),
      state: 'refused',
      refusal: { message: 'The server could not be reached.', hint: null, canRetry: true },
    };
    render(<FileUpload uploads={[refused]} {...on} />);

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await user.click(screen.getByRole('button', { name: 'Dismiss front.png' }));

    expect(on.onRetry).toHaveBeenCalledWith(refused.key);
    expect(on.onDismiss).toHaveBeenCalledWith(refused.key);
  });
});
