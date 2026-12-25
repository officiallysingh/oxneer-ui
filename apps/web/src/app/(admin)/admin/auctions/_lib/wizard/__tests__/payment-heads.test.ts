import type { PaymentHead } from '@oxneer/api';

import {
  nextHeadKey,
  answersOf,
  basesOf,
  headDraftsOf,
  headInputOf,
  headOfType,
  headProblemsOf,
  headTypesOf,
  headsProblemOf,
  headsWithChange,
  headsWithout,
  newHeadDraft,
  outcomesOf,
  type HeadDraft,
} from '../payment-heads';

const FORWARD_BEFORE = { phase: 'PRE_AUCTION', direction: 'FORWARD', currency: 'INR' } as const;
const REVERSE_BEFORE = { ...FORWARD_BEFORE, direction: 'REVERSE' } as const;
const FORWARD_AFTER = { ...FORWARD_BEFORE, phase: 'POST_AUCTION' } as const;

const EMD: HeadDraft = {
  ...newHeadDraft('DEPOSIT', 'a'),
  name: 'EMD',
  description: 'Earnest money deposit',
  value: '50000',
};
const FEE: HeadDraft = {
  ...newHeadDraft('FEE', 'b'),
  name: 'Participation fee',
  description: 'For taking part',
  value: '1000',
};
const GST: HeadDraft = {
  ...newHeadDraft('TAX', 'c'),
  name: 'GST',
  description: 'GST on the fee',
  value: '18',
  baseHead: 'Participation fee',
};

describe('what a head can be', () => {
  test('before the auction: a deposit, a fee or a tax; a share of the price only after it', () => {
    expect(headTypesOf({ phase: 'PRE_AUCTION', direction: 'FORWARD' })).toEqual([
      'DEPOSIT',
      'FEE',
      'TAX',
    ]);
    expect(headTypesOf({ phase: 'POST_AUCTION', direction: 'FORWARD' })).toEqual([
      'DEPOSIT',
      'PRICE',
      'FEE',
      'TAX',
    ]);
    // The winner of an auction that buys is paid: there is no price to take a share of.
    expect(headTypesOf({ phase: 'POST_AUCTION', direction: 'REVERSE' })).toEqual([
      'DEPOSIT',
      'FEE',
      'TAX',
    ]);
  });

  test('its basis follows its type', () => {
    expect(basesOf('DEPOSIT')).toEqual(['FIXED_AMOUNT', 'PERCENTAGE_OF_PRICE']);
    expect(basesOf('FEE')).toEqual(['FIXED_AMOUNT', 'PERCENTAGE_OF_PRICE']);
    expect(basesOf('PRICE')).toEqual(['PERCENTAGE_OF_PRICE']);
    expect(basesOf('TAX')).toEqual(['PERCENTAGE_OF_HEAD']);
  });

  test('the outcomes it answers follow its type and its phase', () => {
    expect(outcomesOf('DEPOSIT', 'PRE_AUCTION')).toEqual(['noAward', 'settlement', 'unfulfilment']);
    expect(outcomesOf('FEE', 'PRE_AUCTION')).toEqual(['noAward', 'settlement', 'unfulfilment']);
    expect(outcomesOf('DEPOSIT', 'POST_AUCTION')).toEqual(['settlement', 'unfulfilment']);
    expect(outcomesOf('PRICE', 'POST_AUCTION')).toEqual(['unfulfilment']);
    // A tax follows its head.
    expect(outcomesOf('TAX', 'PRE_AUCTION')).toEqual([]);
  });

  test('only a deposit before a forward auction can count towards the price, at the settlement', () => {
    const plain = ['REFUNDABLE', 'NON_REFUNDABLE'];

    expect(answersOf('DEPOSIT', 'settlement', FORWARD_BEFORE)).toEqual([...plain, 'CREDITED']);
    expect(answersOf('DEPOSIT', 'noAward', FORWARD_BEFORE)).toEqual(plain);
    expect(answersOf('DEPOSIT', 'unfulfilment', FORWARD_BEFORE)).toEqual(plain);
    expect(answersOf('FEE', 'settlement', FORWARD_BEFORE)).toEqual(plain);
    expect(answersOf('DEPOSIT', 'settlement', REVERSE_BEFORE)).toEqual(plain);
    expect(answersOf('DEPOSIT', 'settlement', FORWARD_AFTER)).toEqual(plain);
  });
});

describe('a new head', () => {
  test('starts with the refund terms the screen presets: the backend has no defaults', () => {
    expect(newHeadDraft('DEPOSIT', 'a')).toEqual({
      key: 'a',
      name: '',
      description: '',
      type: 'DEPOSIT',
      basis: 'FIXED_AMOUNT',
      value: '',
      baseHead: '',
      refundTerms: {
        noAward: 'REFUNDABLE',
        settlement: 'REFUNDABLE',
        unfulfilment: 'NON_REFUNDABLE',
      },
    });
    expect(newHeadDraft('FEE', 'b').refundTerms).toEqual({
      noAward: 'NON_REFUNDABLE',
      settlement: 'NON_REFUNDABLE',
      unfulfilment: 'NON_REFUNDABLE',
    });
    expect(newHeadDraft('TAX', 'c').basis).toBe('PERCENTAGE_OF_HEAD');
    expect(newHeadDraft('PRICE', 'd').basis).toBe('PERCENTAGE_OF_PRICE');
  });

  test('made another type, keeps its words and takes that type’s basis and refund terms', () => {
    const counted: HeadDraft = {
      ...EMD,
      basis: 'PERCENTAGE_OF_PRICE',
      refundTerms: { ...EMD.refundTerms, settlement: 'CREDITED' },
    };

    const asFee = headOfType(counted, 'FEE');
    const asTax = headOfType(counted, 'TAX');

    expect(asFee).toEqual({
      ...counted,
      type: 'FEE',
      refundTerms: newHeadDraft('FEE', 'x').refundTerms,
    });
    expect(asTax.basis).toBe('PERCENTAGE_OF_HEAD');
    expect(asTax.name).toBe('EMD');
    // Back from a tax: the head it was taken of is let go.
    expect(headOfType({ ...GST }, 'FEE')).toEqual(
      expect.objectContaining({ basis: 'FIXED_AMOUNT', baseHead: '' }),
    );
  });
});

describe('what is wrong with a head', () => {
  const problems = (head: HeadDraft, heads: HeadDraft[] = [head]) =>
    headProblemsOf(head, heads, FORWARD_BEFORE);

  test('nothing, when it is whole', () => {
    expect(problems(EMD, [EMD, FEE, GST])).toEqual({});
    expect(problems(GST, [EMD, FEE, GST])).toEqual({});
  });

  test('taxes taken of each other in a circle have no amount: each says so', () => {
    const cess: HeadDraft = { ...GST, key: 'e', name: 'Cess', baseHead: 'GST' };
    const gstOfCess: HeadDraft = { ...GST, baseHead: 'Cess' };
    const circle = [FEE, gstOfCess, cess];

    expect(problems(gstOfCess, circle).baseHead).toBe(
      'Cess is itself taken of GST. Choose a head with an amount of its own.',
    );
    expect(problems(cess, circle).baseHead).toContain('is itself taken of Cess');
    // A tax of a tax is fine as long as the chain ends at a head with an amount.
    expect(problems(cess, [FEE, GST, cess])).toEqual({});
  });

  test('it needs a name of its own and what it is for', () => {
    expect(problems({ ...EMD, name: ' ', description: '' })).toEqual({
      name: 'Give the head a name.',
      description: 'Say what it is for.',
    });
    const twice = { ...FEE, name: ' emd ' };
    expect(problems(twice, [EMD, twice])).toEqual({ name: 'Each head needs a name of its own.' });
  });

  test('an amount is 0 or more, with no more decimals than the currency has', () => {
    expect(problems({ ...EMD, value: '' })).toEqual({ value: 'Enter the amount.' });
    expect(problems({ ...EMD, value: 'ten' })).toEqual({ value: 'Enter the amount.' });
    expect(problems({ ...EMD, value: '-1' })).toEqual({ value: 'An amount is 0 or more.' });
    expect(problems({ ...EMD, value: '0' })).toEqual({});
    expect(problems({ ...EMD, value: '10.005' })).toEqual({
      value: 'An amount in INR has at most 2 decimals.',
    });
    expect(problems({ ...EMD, value: '10.50' })).toEqual({});
  });

  test('a percentage is 0 or more; a share of the price is more than 0 and at most 100', () => {
    const percent: HeadDraft = { ...EMD, basis: 'PERCENTAGE_OF_PRICE' };
    const share: HeadDraft = { ...newHeadDraft('PRICE', 'p'), name: 'Price', description: 'x' };

    expect(problems({ ...percent, value: '' })).toEqual({ value: 'Enter the percentage.' });
    expect(problems({ ...percent, value: '-2' })).toEqual({
      value: 'A percentage is 0 or more.',
    });
    expect(problems({ ...percent, value: '2.5' })).toEqual({});
    for (const value of ['0', '100.5']) {
      expect(headProblemsOf({ ...share, value }, [share], FORWARD_AFTER)).toEqual({
        value: 'A share of the price is more than 0 and at most 100.',
      });
    }
    expect(headProblemsOf({ ...share, value: '100' }, [share], FORWARD_AFTER)).toEqual({});
  });

  test('a tax names the other head it is taken of', () => {
    const needed = { baseHead: 'Choose the head this is a percentage of.' };

    expect(problems({ ...GST, baseHead: '' }, [FEE, GST])).toEqual(needed);
    expect(problems({ ...GST, baseHead: 'Gone' }, [FEE, GST])).toEqual(needed);
    expect(problems({ ...GST, baseHead: 'GST' }, [FEE, GST])).toEqual(needed);
  });

  test('a payment asks for at least one head, and every head is whole', () => {
    expect(headsProblemOf([], FORWARD_BEFORE)).toBe('A payment asks for at least one head.');
    expect(headsProblemOf([EMD, { ...FEE, value: '' }], FORWARD_BEFORE)).toBe(
      'Check the heads of the payment.',
    );
    expect(headsProblemOf([EMD, FEE, GST], FORWARD_BEFORE)).toBeNull();
  });
});

describe('a head as it is sent', () => {
  test('a deposit before the auction answers all three outcomes', () => {
    expect(headInputOf({ ...EMD, name: ' EMD ', value: '50000.50' }, 'PRE_AUCTION')).toEqual({
      name: 'EMD',
      description: 'Earnest money deposit',
      type: 'DEPOSIT',
      basis: 'FIXED_AMOUNT',
      value: 50000.5,
      refundTerms: {
        noAward: 'REFUNDABLE',
        settlement: 'REFUNDABLE',
        unfulfilment: 'NON_REFUNDABLE',
      },
    });
  });

  test('a tax names its head and sends no refund terms; another head sends no base head', () => {
    expect(headInputOf(GST, 'PRE_AUCTION')).toEqual({
      name: 'GST',
      description: 'GST on the fee',
      type: 'TAX',
      basis: 'PERCENTAGE_OF_HEAD',
      value: 18,
      baseHead: 'Participation fee',
    });
    expect(headInputOf({ ...FEE, baseHead: 'EMD' }, 'PRE_AUCTION')).not.toHaveProperty('baseHead');
  });

  test('after the auction a head answers only the outcomes that are left', () => {
    expect(headInputOf(EMD, 'POST_AUCTION').refundTerms).toEqual({
      settlement: 'REFUNDABLE',
      unfulfilment: 'NON_REFUNDABLE',
    });
    // A share of the price starts as the guide writes it: paid back when the sale falls through.
    const share = { ...newHeadDraft('PRICE', 'p'), name: 'Price', description: 'x', value: '10' };
    expect(headInputOf(share, 'POST_AUCTION').refundTerms).toEqual({
      unfulfilment: 'REFUNDABLE',
    });
  });
});

describe('the heads a saved payment holds', () => {
  // As the backend reads them back: not in the order they were sent (recorded: auction-with-payment-steps-200.json).
  const READ = [
    {
      name: 'GST',
      description: 'GST on the fee',
      type: { TAX: 'Tax' },
      basis: { PERCENTAGE_OF_HEAD: 'Percentage of Head' },
      value: 18,
      baseHead: 'Participation fee',
      refundTerms: null,
    },
    {
      name: 'Participation fee',
      description: 'For taking part',
      type: { FEE: 'Fee' },
      basis: { FIXED_AMOUNT: 'Fixed Amount' },
      value: 1000,
      baseHead: null,
      refundTerms: {
        noAward: { NON_REFUNDABLE: 'Non-refundable' },
        settlement: { NON_REFUNDABLE: 'Non-refundable' },
        unfulfilment: { NON_REFUNDABLE: 'Non-refundable' },
      },
    },
    {
      name: 'EMD',
      description: 'Earnest money deposit',
      type: { DEPOSIT: 'Deposit' },
      basis: { FIXED_AMOUNT: 'Fixed Amount' },
      value: 50000,
      baseHead: null,
      refundTerms: {
        noAward: { REFUNDABLE: 'Refundable' },
        settlement: { CREDITED: 'Credited' },
        unfulfilment: { NON_REFUNDABLE: 'Non-refundable' },
      },
    },
  ] as unknown as PaymentHead[];

  test('start the editor in an order of the screen’s own: deposits, fees, each tax after its head', () => {
    const drafts = headDraftsOf(READ);

    expect(drafts.map((head) => head.name)).toEqual(['EMD', 'Participation fee', 'GST']);
    expect(new Set(drafts.map((head) => head.key)).size).toBe(3);
    expect(headDraftsOf([...READ].reverse()).map((head) => head.name)).toEqual(
      drafts.map((head) => head.name),
    );
  });

  test('carry what they hold; an outcome a head does not answer takes the preset', () => {
    const [emd, , gst] = headDraftsOf(READ);

    expect(emd).toEqual(
      expect.objectContaining({
        type: 'DEPOSIT',
        basis: 'FIXED_AMOUNT',
        value: '50000',
        baseHead: '',
        refundTerms: {
          noAward: 'REFUNDABLE',
          settlement: 'CREDITED',
          unfulfilment: 'NON_REFUNDABLE',
        },
      }),
    );
    expect(gst).toEqual(
      expect.objectContaining({ type: 'TAX', value: '18', baseHead: 'Participation fee' }),
    );
  });

  test('sent again as they were read, they are what was saved', () => {
    const sent = headDraftsOf(READ).map((head) => headInputOf(head, 'PRE_AUCTION'));

    expect(sent.find((head) => head.name === 'EMD')?.refundTerms?.settlement).toBe('CREDITED');
    expect(sent.find((head) => head.name === 'GST')).not.toHaveProperty('refundTerms');
  });
});

describe('the heads of a payment while they are edited', () => {
  test('a head renamed takes the taxes taken of it along', () => {
    const renamed = headsWithChange([EMD, FEE, GST], FEE.key, { name: 'Entry fee' });

    expect(renamed.map((head) => head.name)).toEqual(['EMD', 'Entry fee', 'GST']);
    expect(renamed[2]?.baseHead).toBe('Entry fee');
  });

  test('another change touches that head alone; a head without a name yet takes nothing along', () => {
    const changed = headsWithChange([EMD, FEE, GST], EMD.key, { value: '60000' });
    expect(changed).toEqual([{ ...EMD, value: '60000' }, FEE, GST]);

    const unnamed = { ...newHeadDraft('FEE', 'n') };
    const loose = { ...GST, baseHead: '' };
    expect(headsWithChange([unnamed, loose], 'n', { name: 'Fee' })[1]?.baseHead).toBe('');
  });

  test('two heads of one name for a moment: renaming the second leaves the tax with the first', () => {
    // Typing "Participation fee 2" passes through the first head's name, letter by letter.
    const second = { ...FEE, key: 'd' };
    const renamed = headsWithChange([FEE, second, GST], second.key, {
      name: 'Participation fee 2',
    });

    expect(renamed[2]?.baseHead).toBe('Participation fee');
  });

  test('a head removed lets go of the taxes taken of it', () => {
    const left = headsWithout([EMD, FEE, GST], FEE.key);

    expect(left.map((head) => head.name)).toEqual(['EMD', 'GST']);
    expect(left[1]?.baseHead).toBe('');
  });
});

describe('the key of a head added on the screen', () => {
  test('is one no head of the step has, also when the step is opened a second time', () => {
    const first = nextHeadKey('draft-1', []);
    const second = nextHeadKey('draft-1', [newHeadDraft('FEE', first)]);

    expect(first).toBe('draft-1-added-1');
    expect(second).toBe('draft-1-added-2');
    // The first was removed again: the highest counts.
    expect(nextHeadKey('draft-1', [newHeadDraft('FEE', 'draft-1-added-3')])).toBe(
      'draft-1-added-4',
    );
  });
});
