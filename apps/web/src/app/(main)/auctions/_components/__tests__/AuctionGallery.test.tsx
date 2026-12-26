import { filesOfAuction, type StoredFile } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { fireEvent, render, screen } from '@testing-library/react';

import { groupFiles, mediaOf } from '../../_lib/auction-files';
import { AuctionGallery, AuctionGallerySkeleton } from '../AuctionGallery';

jest.mock('@/lib/api', () => ({ API_URL: 'http://backend.test', api: {} }));

const AUCTION = '6b2cfa7872f8aec7728fedfe';
const place = filesOfAuction(AUCTION);
/** Two pictures of the listing, then the auction's own: a picture, a picture kept as a document, a PDF. */
const recorded = recordedAnswer('197-files-list.json').body as StoredFile[];
const pictures = mediaOf(groupFiles(recorded));
const VIDEO: StoredFile = { id: 'video-1', fileName: 'walkaround.mp4', type: 'VIDEO' };

const addressOf = (file: StoredFile) =>
  `http://backend.test/api/v1/auctions/${AUCTION}/blobs/${file.id}/download`;
const show = (media: StoredFile[]) =>
  render(<AuctionGallery media={media} place={place} subject="Vintage watch" />);
const large = () => screen.getByRole('img', { name: /^Vintage watch: picture/ });
const chooser = (name: string) => screen.getByRole('button', { name });

describe('the gallery of an auction', () => {
  test('shows the first picture large, read at the auction’s own address', () => {
    show(pictures);

    expect(large()).toHaveAttribute('src', addressOf(pictures[0]!));
    expect(large()).toHaveAccessibleName('Vintage watch: picture 1 of 3');
  });

  test('offers every picture to choose, and says which one is shown', () => {
    show(pictures);

    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(chooser('Show picture 1 of 3')).toHaveAttribute('aria-pressed', 'true');
    expect(chooser('Show picture 2 of 3')).toHaveAttribute('aria-pressed', 'false');
  });

  test('shows the picture that is chosen', () => {
    show(pictures);

    fireEvent.click(chooser('Show picture 3 of 3'));

    expect(large()).toHaveAttribute('src', addressOf(pictures[2]!));
    expect(large()).toHaveAccessibleName('Vintage watch: picture 3 of 3');
    expect(chooser('Show picture 3 of 3')).toHaveAttribute('aria-pressed', 'true');
    expect(chooser('Show picture 1 of 3')).toHaveAttribute('aria-pressed', 'false');
  });

  test('leaves out what is no picture and no video: a picture kept as a document, a PDF', () => {
    show(pictures);

    const sources = screen
      .getAllByRole('img', { hidden: true })
      .map((img) => img.getAttribute('src'));
    const certificate = recorded.find((file) => file.fileName === 'certificate.png')!;
    expect(sources).not.toContain(addressOf(certificate));
  });

  test('one picture alone has nothing to choose from', () => {
    show([pictures[0]!]);

    expect(large()).toHaveAccessibleName('Vintage watch: picture 1 of 1');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('a video is chosen like a picture, and plays with its own controls', () => {
    show([...pictures, VIDEO]);

    fireEvent.click(chooser('Show video 4 of 4'));

    const video = screen.getByLabelText('Vintage watch: video 4 of 4');
    expect(video.tagName).toBe('VIDEO');
    expect(video).toHaveAttribute('src', addressOf(VIDEO));
    expect(video).toHaveAttribute('controls');
    expect(screen.queryByRole('img', { name: /^Vintage watch/ })).not.toBeInTheDocument();
  });

  test('a picture that does not load says so in its place', () => {
    show([pictures[0]!]);

    fireEvent.error(large());

    expect(screen.getByText('This picture could not be loaded.')).toBeInTheDocument();
  });

  test('an auction without pictures and videos has no gallery at all', () => {
    const { container } = show([]);

    expect(container).toBeEmptyDOMElement();
  });

  test('when the chosen file is gone from the list, the first one is shown', () => {
    const { rerender } = show(pictures);
    fireEvent.click(chooser('Show picture 3 of 3'));

    rerender(<AuctionGallery media={pictures.slice(0, 2)} place={place} subject="Vintage watch" />);

    expect(large()).toHaveAttribute('src', addressOf(pictures[0]!));
  });

  test('its place says that the pictures are loading', () => {
    render(<AuctionGallerySkeleton />);

    expect(screen.getByLabelText('Loading pictures')).toHaveAttribute('aria-busy', 'true');
  });
});
