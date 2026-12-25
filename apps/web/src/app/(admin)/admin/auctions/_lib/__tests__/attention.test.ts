import type { AuctionAttention } from '@oxneer/api';

import { P, viewerOf, type Permission } from '@/lib/permissions';

import { attentionActions, attentionKeyOf, participantsPathOf } from '../attention';

function viewerWith(...permissions: Permission[]) {
  return viewerOf({ username: 'viewer', permissions } as Parameters<typeof viewerOf>[0]);
}

const START_OVERDUE: AuctionAttention = {
  auctionId: 'a1',
  reason: { START_OVERDUE: 'Start overdue' },
  actions: ['RUN_NOW', 'CANCEL'],
};
const SETTLEMENT_OVERDUE: AuctionAttention = {
  auctionId: 'a2',
  reason: { SETTLEMENT_OVERDUE: 'Settlement overdue' },
  stepId: 's1',
  actions: ['RUN_NOW', 'COMPLETE_STEP', 'DECLARE_DEFAULT'],
};
const DECISION_AWAITED: AuctionAttention = {
  auctionId: 'a2',
  reason: { DECISION_AWAITED: 'Waits for your decision' },
  stepId: 's2',
  actions: ['CONFIRM_STEP', 'REJECT_STEP'],
};

describe('the buttons of an entry of "Needs attention"', () => {
  test('someone who may run and cancel gets both for an overdue start', () => {
    const viewer = viewerWith(P.auctions.award, P.auctions.cancel);
    expect(attentionActions(START_OVERDUE, viewer)).toEqual(['run', 'cancel']);
  });

  test('running needs the permission to award, cancelling the one to cancel', () => {
    expect(attentionActions(START_OVERDUE, viewerWith(P.auctions.read))).toEqual([]);
    expect(attentionActions(START_OVERDUE, viewerWith(P.auctions.cancel))).toEqual(['cancel']);
    expect(attentionActions(START_OVERDUE, viewerWith(P.auctions.award))).toEqual(['run']);
  });

  test('an entry about a step leads to the step, once, whatever may be done with it', () => {
    const viewer = viewerWith(P.auctions.award);
    expect(attentionActions(SETTLEMENT_OVERDUE, viewer)).toEqual(['run', 'step']);
    expect(attentionActions(DECISION_AWAITED, viewer)).toEqual(['step']);
  });

  test('never a button the platform does not name', () => {
    const viewer = viewerWith(P.auctions.award, P.auctions.cancel);
    expect(attentionActions(DECISION_AWAITED, viewer)).not.toContain('run');
    expect(attentionActions({ auctionId: 'a3', actions: null }, viewer)).toEqual([]);
    expect(attentionActions({ auctionId: 'a3' }, viewer)).toEqual([]);
  });
});

test('two entries of one auction have keys of their own', () => {
  expect(attentionKeyOf(SETTLEMENT_OVERDUE)).toBe('a2:SETTLEMENT_OVERDUE:s1');
  expect(attentionKeyOf(DECISION_AWAITED)).toBe('a2:DECISION_AWAITED:s2');
  expect(attentionKeyOf(START_OVERDUE)).toBe('a1:START_OVERDUE');
});

test('the steps are decided where the participants are', () => {
  expect(participantsPathOf('a2')).toBe('/admin/auctions/a2/view?tab=people');
});
