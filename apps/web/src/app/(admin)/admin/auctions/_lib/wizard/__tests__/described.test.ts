import type { Evaluation } from '@oxneer/api';

import { describedPolicy, describedStep } from '../described';

/** An evaluation as the backend answers it: its `result` is not always the text the type says. */
const answered = (evaluation: object): Evaluation => evaluation as Evaluation;

describe('a policy as the platform describes it', () => {
  test('is its line and its full text', () => {
    expect(
      describedPolicy({
        result: 'Bids are increased by percentage of 5%, capped at ₹20.',
        description: 'For example if Standing Price is ₹10000 the next bid could be …',
        details: { timeWindowAlt: 'Applicable for duration of 30 Minutes' },
      }),
    ).toEqual({
      line: 'Bids are increased by percentage of 5%, capped at ₹20.',
      text: 'For example if Standing Price is ₹10000 the next bid could be …',
      notes: [],
    });
  });

  test('is nothing where the platform says nothing', () => {
    expect(describedPolicy(null)).toBeNull();
    expect(describedPolicy({ result: null, description: '  ' })).toBeNull();
  });
});

describe('a step as the platform describes it', () => {
  test('is its line, its full text and its deadline in words', () => {
    expect(
      describedStep({
        result: 'Bank details',
        description: 'Required to receive refundable payments',
        details: {
          properties: [{ 'Bank Name': true }],
          deadline: '2 Days after the Award',
          deadlineDescription: 'Give the bank details within 2 Days after the Award',
        },
      }),
    ).toEqual({
      line: 'Bank details',
      text: 'Required to receive refundable payments',
      notes: ['Give the bank details within 2 Days after the Award'],
    });
  });

  test('of a payment is each head with its amount and what becomes of it, then the deadline', () => {
    // A payment's `result` is a number before the auction, and its `description` says how the
    // evaluation went, not what the step means (BF-20-27): neither is shown.
    expect(
      describedStep(
        answered({
          result: 50000,
          description: 'Payment Heads evaluated',
          details: {
            EMD: {
              amount: '₹50000.00',
              type: 'Deposit',
              description: 'Earnest money deposit',
              terms: 'Returned if you don’t win. Counted towards the price if you win.',
            },
            deadline: '1 Day before Auction Start Time',
            deadlineDescription: 'Pay 1 Day before Auction Start Time',
          },
        }),
      ),
    ).toEqual({
      line: null,
      text: null,
      notes: [
        'EMD: ₹50000.00. Returned if you don’t win. Counted towards the price if you win.',
        'Pay 1 Day before Auction Start Time',
      ],
    });
  });

  test('of a payment after the award keeps the line, a share of the price', () => {
    expect(
      describedStep({
        result: '100% of Winning Price',
        description: 'Couldn’t determine Payment Heads',
        details: {
          'Winning amount': {
            amount: '100% of Winning Price',
            type: 'Price',
            terms: 'Returned if you win but don’t complete the purchase.',
          },
          deadlineDescription: 'Pay within 3 Days after the Award',
        },
      }),
    ).toEqual({
      line: '100% of Winning Price',
      text: null,
      notes: [
        'Winning amount: 100% of Winning Price. Returned if you win but don’t complete the purchase.',
        'Pay within 3 Days after the Award',
      ],
    });
  });

  test('is nothing where the platform says nothing', () => {
    expect(describedStep(null)).toBeNull();
    expect(describedStep({ result: null, description: null, details: {} })).toBeNull();
  });
});
