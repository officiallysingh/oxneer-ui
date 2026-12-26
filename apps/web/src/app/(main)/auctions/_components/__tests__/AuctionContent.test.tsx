import { filesOfAuction, type StoredFile } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { TooltipProvider } from '@oxneer/ui';
import { fireEvent, render, screen, within } from '@testing-library/react';

import { auctionWith } from '../../_testing/auction-fixture';
import { groupFiles } from '../../_lib/auction-files';
import { AuctionDocuments, AuctionFilesProblem } from '../AuctionDocuments';
import { AuctionFacts } from '../AuctionFacts';
import { AuctionItems } from '../AuctionItems';

jest.mock('@/lib/api', () => ({ API_URL: 'http://backend.test', api: {} }));

const AUCTION = '6b2cfa7872f8aec7728fedfe';
const place = filesOfAuction(AUCTION);
const recorded = recordedAnswer('197-files-list.json').body as StoredFile[];

const ITEM = { id: 'listing-1', name: 'Omega Seamaster', description: 'From 1962', quantity: 1 };

describe('what an auction offers', () => {
  const items = () => [...document.querySelectorAll('[data-slot="auction-item"]')] as HTMLElement[];

  test('a single item: its name, its text, how many, and the picture of its listing', () => {
    render(
      <AuctionItems
        auction={auctionWith({
          unit: { type: { SINGLE_UNIT: 'Single Item (Atomic)' }, name: 'Lot 7', item: ITEM },
        })}
      />,
    );

    expect(screen.getByRole('heading', { name: 'What is on offer' })).toBeInTheDocument();
    expect(items()).toHaveLength(1);
    expect(items()[0]).toHaveTextContent('Omega Seamaster');
    expect(items()[0]).toHaveTextContent('From 1962');
    expect(items()[0]).toHaveTextContent('Quantity: 1');
    expect(items()[0]!.querySelector('img')).toHaveAttribute(
      'src',
      'http://backend.test/api/v1/listings/listing-1/thumbnail/content',
    );
    expect(screen.queryByText(/offered together/)).not.toBeInTheDocument();
  });

  test('several pieces of one item say how many', () => {
    render(
      <AuctionItems
        auction={auctionWith({
          unit: { type: { SINGLE_UNIT: 'Single' }, name: 'Lot', item: { ...ITEM, quantity: 12 } },
        })}
      />,
    );

    expect(items()[0]).toHaveTextContent('Quantity: 12');
  });

  test('a bundle: every item, and that one winner takes them all', () => {
    const strap = { id: 'listing-2', name: 'Leather strap', description: null, quantity: 2 };
    render(
      <AuctionItems
        auction={auctionWith({
          unit: { type: { BUNDLE: 'Bundle' }, name: 'Watch set', items: [ITEM, strap] },
        })}
      />,
    );

    expect(
      screen.getByText('Watch set: 2 items, offered together. One winner takes them all.'),
    ).toBeInTheDocument();
    expect(items().map((item) => within(item).getByText(/Quantity/).textContent)).toEqual([
      'Quantity: 1',
      'Quantity: 2',
    ]);
    expect(items()[1]).toHaveTextContent('Leather strap');
  });

  test('an item whose listing has no picture shows a mark in its place', () => {
    render(
      <AuctionItems
        auction={auctionWith({
          unit: { type: { SINGLE_UNIT: 'Single' }, name: 'Lot', item: ITEM },
        })}
      />,
    );

    fireEvent.error(items()[0]!.querySelector('img')!);

    expect(items()[0]!.querySelector('img')).not.toBeInTheDocument();
    expect(items()[0]!.querySelector('svg')).toBeInTheDocument();
  });

  test('an answer without a unit shows no section', () => {
    const { container } = render(<AuctionItems auction={auctionWith({ unit: null })} />);

    expect(container).toBeEmptyDOMElement();
  });
});

describe('the documents of an auction', () => {
  const show = (documents: StoredFile[]) =>
    render(
      <TooltipProvider>
        <AuctionDocuments documents={documents} place={place} />
      </TooltipProvider>,
    );

  test('are listed to download from the auction’s own address', () => {
    show(groupFiles(recorded).documents);

    expect(screen.getByRole('heading', { name: 'Documents' })).toBeInTheDocument();
    const brochure = recorded.find((file) => file.fileName === 'brochure.pdf')!;
    expect(screen.getByRole('link', { name: 'Download brochure.pdf' })).toHaveAttribute(
      'href',
      `http://backend.test/api/v1/auctions/${AUCTION}/blobs/${brochure.id}/download`,
    );
    // A picture the auctioneer added as a document is listed with them.
    expect(screen.getByRole('link', { name: 'Download certificate.png' })).toBeInTheDocument();
  });

  test('offer nothing to delete', () => {
    show(groupFiles(recorded).documents);

    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
  });

  test('say where each comes from: the item, or the terms step', () => {
    show([
      { id: 'd1', fileName: 'manual.pdf', type: 'DOCUMENT', classifier: 'LISTING_FILE' },
      {
        id: 'd2',
        fileName: 'terms.pdf',
        type: 'DOCUMENT',
        classifier: 'WORKFLOW_FILE',
        partId: 'step-terms',
      },
      { id: 'd3', fileName: 'catalogue.pdf', type: 'DOCUMENT', classifier: 'AUCTION_FILE' },
    ]);

    const rows = screen.getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('About the item');
    expect(rows[1]).toHaveTextContent('Document · Terms');
    expect(rows[2]).not.toHaveTextContent('About the item');
    expect(rows[2]).not.toHaveTextContent('Terms');
  });

  test('an auction without documents has no section', () => {
    const { container } = render(<AuctionDocuments documents={[]} place={place} />);

    expect(container).toBeEmptyDOMElement();
  });

  test('files that could not be read are said in their place, and read again', () => {
    const onRetry = jest.fn();
    render(<AuctionFilesProblem onRetry={onRetry} />);

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'The pictures and documents of this auction could not be read.',
    );
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('how an auction works, as facts', () => {
  const factOf = (label: string) => screen.getByText(label).parentElement as HTMLElement;

  test('what participants see of offers and of each other comes from the protocol, in the backend’s sentences', () => {
    render(<AuctionFacts auction={auctionWith()} />);

    expect(factOf('Offers')).toHaveTextContent('Open offers, each beating the standing price');
    expect(factOf('What participants see of offers')).toHaveTextContent(
      'Each participant sees their own rank',
    );
    expect(factOf('What participants see of each other')).toHaveTextContent(
      'Alias and avatar only',
    );
  });

  test('a clock whose price falls is not told as "prices go up": its format says how it runs', () => {
    const dutch = auctionWith({
      protocol: {
        mechanism: { CLOCKED: 'A clock moves the price; participants accept it or stay in' },
        format: { FIRST_ACCEPTANCE: 'The price moves in the participants’ favour' },
      },
    });
    render(<AuctionFacts auction={dutch} />);

    expect(factOf('Direction')).toHaveTextContent(
      'The auctioneer sells, and participants bid to buy',
    );
    expect(factOf('Direction')).not.toHaveTextContent('prices go up');
    expect(factOf('Offers')).toHaveTextContent(
      'A clock moves the price; participants accept it or stay in. The price moves in the participants’ favour',
    );
  });

  test('an answer without a protocol leaves those facts out and shows no blank ones', () => {
    render(<AuctionFacts auction={auctionWith({ protocol: null })} />);

    expect(screen.queryByText('Offers')).not.toBeInTheDocument();
    expect(screen.queryByText('What participants see of offers')).not.toBeInTheDocument();
    expect(screen.queryByText('What participants see of each other')).not.toBeInTheDocument();
  });

  test('currency and time zone are the auction’s own settings', () => {
    render(
      <AuctionFacts
        auction={auctionWith({ settings: { currency: 'USD', timeZone: 'Asia/Dubai' } })}
      />,
    );

    expect(factOf('Currency')).toHaveTextContent('USD');
    expect(factOf('Auction time zone')).toHaveTextContent('Asia/Dubai');
  });

  test.each([
    ['FORWARD', 'The auctioneer sells: prices go up, and the highest bid wins'],
    ['REVERSE', 'The auctioneer buys: prices go down, and the lowest ask wins'],
  ])('a %s auction says its direction in words', (direction, words) => {
    render(<AuctionFacts auction={auctionWith({ direction: { [direction]: direction } })} />);

    expect(factOf('Direction')).toHaveTextContent(words);
  });

  test.each([
    ['PUBLIC', 'Anyone with an account'],
    ['PRIVATE', 'Invited participants only'],
  ])('a %s auction says who can join', (accessibility, words) => {
    render(
      <AuctionFacts auction={auctionWith({ accessibility: { [accessibility]: accessibility } })} />,
    );

    expect(factOf('Who can join')).toHaveTextContent(words);
  });

  test('what is on offer is not repeated here: it has a section of its own', () => {
    render(<AuctionFacts auction={auctionWith()} />);

    expect(screen.queryByText('What is on offer')).not.toBeInTheDocument();
    expect(screen.queryByText('Single Item (Atomic)')).not.toBeInTheDocument();
  });

  test('names the categories and the sub-categories', () => {
    render(<AuctionFacts auction={auctionWith()} />);

    expect(factOf('Category')).toHaveTextContent('Watches, Vintage');
  });
});
