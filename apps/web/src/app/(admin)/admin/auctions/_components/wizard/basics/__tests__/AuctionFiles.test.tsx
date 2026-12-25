import {
  deleteFile,
  getAuction,
  getSetupSummary,
  listFiles,
  uploadFile,
  type StoredFile,
  type Written,
} from '@oxneer/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  AuctionSetupProvider,
  NewAuctionSetupProvider,
  useAuctionSetup,
} from '../../../../_context';
import {
  auctionIn,
  newQueryClient,
  refused,
  renderOnPage,
} from '../../../../testing/auction-testing';
import { AuctionFilesRow } from '../AuctionFiles';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getAuction: jest.fn(),
  getSetupSummary: jest.fn(),
  listFiles: jest.fn(),
  uploadFile: jest.fn(),
  deleteFile: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {}, API_URL: 'http://backend.test' }));

const readFiles = jest.mocked(listFiles);
const upload = jest.mocked(uploadFile);
const remove = jest.mocked(deleteFile);

const AUCTION_ID = 'a1';
const PLACE = { address: `/api/v1/auctions/${AUCTION_ID}/blobs` };

const stored = (
  id: string,
  fileName: string,
  type: StoredFile['type'],
  classifier = 'AUCTION_FILE',
): StoredFile => ({
  id,
  fileName,
  type,
  classifier,
  mediaType: 'application/octet-stream',
  size: '2048',
});

const FRONT = stored('f1', 'front.png', 'IMAGE');
const REPORT = stored('f2', 'inspection.pdf', 'DOCUMENT');
const LISTINGS_PHOTO = stored('f3', 'iphone-1.jpeg', 'IMAGE', 'LISTING_FILE');

const picture = new File(['picture'], 'side.png', { type: 'image/png' });

/** Sends a save through the setup, so a test can read the version the wizard holds. */
function VersionProbe({ onSent }: { onSent: (ifMatch: string) => void }) {
  const setup = useAuctionSetup();
  const send = () =>
    void setup.save(async (ifMatch): Promise<Written> => {
      onSent(ifMatch);
      return { etag: ifMatch };
    });
  return (
    <>
      <button type="button" onClick={send}>
        Probe the version
      </button>
      <output aria-label="Files changing">{String(setup.filesChanging)}</output>
    </>
  );
}

function showFiles({ published = false }: { published?: boolean } = {}) {
  const opened = {
    data: {
      ...auctionIn(published ? 'PUBLISHED' : 'DRAFT'),
      id: AUCTION_ID,
      updateAllowed: !published,
    },
    etag: '"1"',
  };
  jest.mocked(getAuction).mockResolvedValue(opened);
  jest.mocked(getSetupSummary).mockResolvedValue({} as never);
  const onSent = jest.fn();
  const { container } = renderOnPage(
    newQueryClient(),
    <AuctionSetupProvider opened={opened}>
      <AuctionFilesRow />
      <VersionProbe onSent={onSent} />
    </AuctionSetupProvider>,
  );
  const fileInput = () => container.querySelector('input[type="file"]') as HTMLInputElement;
  return { user: userEvent.setup(), fileInput, onSent };
}

beforeEach(() => {
  jest.resetAllMocks();
  readFiles.mockResolvedValue([LISTINGS_PHOTO, FRONT, REPORT]);
});

test('an auction that is not created yet takes no files, and says when it will', () => {
  renderOnPage(
    newQueryClient(),
    <NewAuctionSetupProvider>
      <AuctionFilesRow />
    </NewAuctionSetupProvider>,
  );

  expect(screen.getByText(/Files can be added once the auction is saved/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Choose files' })).not.toBeInTheDocument();
  expect(readFiles).not.toHaveBeenCalled();
});

test('a draft shows its own files in groups, not its listing’s', async () => {
  showFiles();

  const pictures = await screen.findByRole('group', { name: 'Pictures (1)' });
  expect(within(pictures).getByText('front.png')).toBeInTheDocument();
  expect(
    within(screen.getByRole('group', { name: 'Documents (1)' })).getByText('inspection.pdf'),
  ).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: /^Videos/ })).not.toBeInTheDocument();
  expect(screen.queryByText('iphone-1.jpeg')).not.toBeInTheDocument();
  expect(screen.getByText('2 of 50 files.')).toBeInTheDocument();
  expect(readFiles).toHaveBeenCalledWith(expect.anything(), PLACE);
});

test('each file is downloaded from the auction’s own address', async () => {
  showFiles();

  const link = await screen.findByRole('link', { name: 'Download inspection.pdf' });

  expect(link).toHaveAttribute('href', `http://backend.test${PLACE.address}/f2/download`);
});

test('a draft without files says so, and offers to add some', async () => {
  readFiles.mockResolvedValue([LISTINGS_PHOTO]);
  showFiles();

  expect(await screen.findByText('No files yet.')).toBeInTheDocument();
  expect(screen.getByText('0 of 50 files.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Choose files' })).toBeEnabled();
});

test('a picked file is uploaded at once, listed, and its answer’s version is the wizard’s', async () => {
  const side = stored('f4', 'side.png', 'IMAGE');
  upload.mockImplementation(async () => {
    readFiles.mockResolvedValue([FRONT, REPORT, side]);
    return { id: 'f4', etag: '"2"' };
  });
  const { user, fileInput, onSent } = showFiles();
  await screen.findByText('front.png');

  await user.upload(fileInput(), picture);

  expect(await screen.findByText('side.png')).toBeInTheDocument();
  expect(upload).toHaveBeenCalledWith(expect.anything(), PLACE, picture, { asDocument: false });
  expect(screen.getByText('3 of 50 files.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Probe the version' }));
  await waitFor(() => expect(onSent).toHaveBeenCalledWith('"2"'));
});

test('a picture can be kept as a document', async () => {
  upload.mockResolvedValue({ id: 'f4', etag: '"2"' });
  const { user, fileInput } = showFiles();
  await screen.findByText('front.png');

  await user.click(screen.getByRole('checkbox', { name: 'Keep pictures as documents' }));
  await user.upload(fileInput(), picture);

  await waitFor(() =>
    expect(upload).toHaveBeenCalledWith(expect.anything(), PLACE, picture, { asDocument: true }),
  );
});

test('while a file is on its way the setup knows, so nothing else is saved meanwhile', async () => {
  let stored: (written: Written) => void = () => undefined;
  upload.mockReturnValue(new Promise<Written>((resolve) => (stored = resolve)));
  const { user, fileInput } = showFiles();
  await screen.findByText('front.png');
  const changing = () => screen.getByLabelText('Files changing').textContent;
  expect(changing()).toBe('false');

  await user.upload(fileInput(), picture);
  await waitFor(() => expect(changing()).toBe('true'));

  stored({ id: 'f4', etag: '"2"' });
  await waitFor(() => expect(changing()).toBe('false'));
});

test('a refused file stays with the backend’s sentence', async () => {
  upload.mockRejectedValue(
    refused(413, 'blob-max-size-exceeded', 'The file is larger than the 1 MB an image may have'),
  );
  const { user, fileInput } = showFiles();
  await screen.findByText('front.png');

  await user.upload(fileInput(), picture);

  expect(
    await screen.findByText('The file is larger than the 1 MB an image may have'),
  ).toBeInTheDocument();
});

test('a file is deleted after a question, and the answer’s version is the wizard’s', async () => {
  remove.mockImplementation(async () => {
    readFiles.mockResolvedValue([REPORT]);
    return { etag: '"2"' };
  });
  const { user, onSent } = showFiles();

  await user.click(await screen.findByRole('button', { name: 'Delete front.png' }));
  await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /Delete/ }));

  await waitFor(() => expect(screen.queryByText('front.png')).not.toBeInTheDocument());
  expect(remove).toHaveBeenCalledWith(expect.anything(), PLACE, 'f1');
  expect(screen.getByText('1 of 50 files.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Probe the version' }));
  await waitFor(() => expect(onSent).toHaveBeenCalledWith('"2"'));
});

test('with fifty files no more is taken, and the row says what to do', async () => {
  readFiles.mockResolvedValue(
    Array.from({ length: 50 }, (_, index) => stored(`f${index}`, `photo-${index}.png`, 'IMAGE')),
  );
  showFiles();

  expect(await screen.findByText('50 of 50 files. Delete one to add another.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Choose files' })).toBeDisabled();
});

test('files that could not be read are said so, and can be read again', async () => {
  readFiles.mockRejectedValueOnce(refused(500, 'internal-server-error', 'Something went wrong'));
  const { user } = showFiles();

  expect(await screen.findByText('The files could not be read.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText('front.png')).toBeInTheDocument();
});

test('once published the files are only shown: none is added and none deleted', async () => {
  showFiles({ published: true });

  expect(await screen.findByText('front.png')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Download front.png' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Choose files' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Delete front.png' })).not.toBeInTheDocument();
});
