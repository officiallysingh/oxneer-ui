/** @jest-environment node */
import type { AuctionPolicy, Step } from '@oxneer/api';

import { auctionItself, historySubjectsOf, subjectOfKey } from '../history-subjects';

const STEPS = [
  { id: 's1', name: 'Terms and Conditions' },
  { id: 's2', name: 'Deposit' },
] as Step[];
const POLICIES = [
  {
    id: 'p1',
    name: 'Price progression policy',
    policies: [{ id: 'r1', name: 'Steps' }],
  },
  { id: 'p2', name: 'Soft Close Policy' },
] as unknown as AuctionPolicy[];

describe('historySubjectsOf', () => {
  it('always offers the auction itself, first', () => {
    expect(historySubjectsOf('a1', {})).toEqual([
      { key: 'auction:a1', record: 'auction', id: 'a1', name: 'The auction', group: null },
    ]);
    expect(auctionItself('a1').key).toBe('auction:a1');
  });

  it('offers each step, each policy with its price rule policies under it, and the item', () => {
    const subjects = historySubjectsOf('a1', {
      steps: STEPS,
      policies: POLICIES,
      unit: { id: 'u1', name: 'Office chairs' },
    });

    expect(subjects.map((one) => [one.group, one.name, one.record, one.id])).toEqual([
      [null, 'The auction', 'auction', 'a1'],
      ['Item', 'Office chairs', 'unit', 'u1'],
      ['Policies', 'Price progression policy', 'policy', 'p1'],
      ['Policies', 'Price progression policy › Steps', 'policy', 'r1'],
      ['Policies', 'Soft Close Policy', 'policy', 'p2'],
      ['Steps', 'Terms and Conditions', 'step', 's1'],
      ['Steps', 'Deposit', 'step', 's2'],
    ]);
  });

  it('leaves out a part that has no id yet', () => {
    const subjects = historySubjectsOf('a1', { steps: [{ name: 'Unsaved' }] as Step[] });

    expect(subjects).toHaveLength(1);
  });
});

describe('subjectOfKey', () => {
  const subjects = historySubjectsOf('a1', { steps: STEPS });

  it('finds the chosen subject', () => {
    expect(subjectOfKey(subjects, 'step:s2')).toMatchObject({ name: 'Deposit' });
  });

  it('falls back to the auction when the chosen one is not offered (any more)', () => {
    expect(subjectOfKey(subjects, 'policy:gone')).toMatchObject({ record: 'auction' });
    expect(subjectOfKey(subjects, null)).toMatchObject({ record: 'auction' });
  });
});
