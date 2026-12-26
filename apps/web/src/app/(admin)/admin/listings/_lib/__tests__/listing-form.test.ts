import type { Listing } from '@oxneer/api';

import {
  creationOf,
  creationRules,
  detailsChangeOf,
  detailsRules,
  detailsValuesOf,
  listingErrorItems,
  NEW_LISTING,
  type ListingCreationValues,
  type ListingDetailsValues,
} from '../listing-form';

const TYPED: ListingCreationValues = {
  name: 'iPhone 14',
  description: 'Sealed box, 128 GB',
  subCategory: 'sub-1',
  tags: ['phone'],
  quantity: '5',
};

/** The first message of each field, which is the one a form shows. */
function messagesOf(answer: { error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  const messages: Record<string, string> = {};
  for (const issue of answer.error?.issues ?? []) {
    messages[String(issue.path[0])] ??= issue.message;
  }
  return messages;
}

describe('the rules of a new listing', () => {
  test('an empty form names what is missing', () => {
    expect(messagesOf(creationRules.safeParse(NEW_LISTING))).toEqual({
      name: 'Enter a name',
      subCategory: 'Choose a sub-category',
      quantity: 'Enter how many are in stock',
    });
  });

  test('a description is optional, and takes at least two characters when given', () => {
    expect(creationRules.safeParse({ ...TYPED, description: '' }).success).toBe(true);
    expect(messagesOf(creationRules.safeParse({ ...TYPED, description: 'x' }))).toEqual({
      description: 'At least 2 characters',
    });
  });

  test.each(['0', '-1', '1.5', 'five', '2147483648'])('a quantity of %s is refused', (quantity) => {
    expect(messagesOf(creationRules.safeParse({ ...TYPED, quantity }))).toEqual({
      quantity: 'A whole number from 1 to 2,14,74,83,647',
    });
  });

  test('a listing takes three tags', () => {
    expect(
      messagesOf(creationRules.safeParse({ ...TYPED, tags: ['one', 'two', 'three', 'four'] })),
    ).toEqual({ tags: '3 tags at most' });
  });

  test('what is typed is trimmed', () => {
    const answer = creationRules.safeParse({ ...TYPED, name: '  iPhone 14 ', quantity: ' 5 ' });

    expect(answer.data).toMatchObject({ name: 'iPhone 14', quantity: '5' });
  });
});

describe('the request that creates', () => {
  test('carries the quantity as a number', () => {
    expect(creationOf(TYPED)).toEqual({
      name: 'iPhone 14',
      description: 'Sealed box, 128 GB',
      quantity: 5,
      subCategory: 'sub-1',
      tags: ['phone'],
    });
  });

  test('leaves out a description and tags that were not given', () => {
    expect(creationOf({ ...TYPED, description: '', tags: [] })).toEqual({
      name: 'iPhone 14',
      quantity: 5,
      subCategory: 'sub-1',
    });
  });
});

describe('a change of the details', () => {
  const HELD: ListingDetailsValues = {
    name: 'iPhone 14',
    description: 'Sealed box',
    subCategory: 'sub-1',
    tags: ['phone'],
  };

  test('a description that was saved can be replaced and not removed', () => {
    expect(messagesOf(detailsRules(HELD).safeParse({ ...HELD, description: '' }))).toEqual({
      description: 'A description can be replaced, not removed',
    });
    expect(detailsRules(HELD).safeParse({ ...HELD, description: 'Open box' }).success).toBe(true);
  });

  test('a listing saved without a description may stay without', () => {
    const held = { ...HELD, description: '' };

    expect(detailsRules(held).safeParse(held).success).toBe(true);
  });

  test('sends only what was changed', () => {
    expect(detailsChangeOf({ ...HELD, name: 'iPhone 15' }, ['name'])).toEqual({
      name: 'iPhone 15',
    });
    expect(detailsChangeOf({ ...HELD, subCategory: 'sub-2' }, ['subCategory'])).toEqual({
      subCategory: 'sub-2',
    });
  });

  test('tags that were all taken away are sent as none', () => {
    expect(detailsChangeOf({ ...HELD, tags: [] }, ['tags'])).toEqual({ tags: [] });
  });

  test('the form is filled from the listing', () => {
    const listing = {
      name: 'iPhone 14',
      description: '',
      tags: ['phone'],
      subCategory: { id: 'sub-1', name: 'Mobile', icon: null },
    } as Listing;

    expect(detailsValuesOf(listing)).toEqual({
      name: 'iPhone 14',
      description: '',
      subCategory: 'sub-1',
      tags: ['phone'],
    });
  });
});

test('what is wrong is listed in the order of the screen, each with its field', () => {
  const items = listingErrorItems({
    quantity: { type: 'custom', message: 'Enter how many are in stock' },
    name: { type: 'custom', message: 'Enter a name' },
  });

  expect(items).toEqual([
    { fieldId: 'listing-name', label: 'Name', message: 'Enter a name' },
    { fieldId: 'listing-quantity', label: 'Quantity', message: 'Enter how many are in stock' },
  ]);
});
