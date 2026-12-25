import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';

import { TagsField } from '../TagsField';

/** The field with the tags held as the form holds them. */
function TagsOfAForm({ first = [], error }: { first?: string[]; error?: string }) {
  const [tags, setTags] = useState(first);
  return <TagsField tags={tags} onChange={setTags} error={error} />;
}

const shownTags = () =>
  screen.queryAllByRole('listitem').map((item) => item.textContent?.trim() ?? '');

describe('the tags of an auction', () => {
  test('a typed tag is added with Enter and shown as a chip', async () => {
    render(<TagsOfAForm />);

    await userEvent.type(screen.getByRole('textbox', { name: 'Tags' }), 'apple{Enter}');

    expect(shownTags()).toEqual(['apple']);
    expect(screen.getByRole('textbox', { name: 'Tags' })).toHaveValue('');
  });

  test('"Add tag" adds it too, with the spaces between its words tidied', async () => {
    render(<TagsOfAForm />);

    await userEvent.type(screen.getByRole('textbox', { name: 'Tags' }), '  used   phone ');
    await userEvent.click(screen.getByRole('button', { name: 'Add tag' }));

    expect(shownTags()).toEqual(['used phone']);
  });

  test('a text that is no tag is not added, and the field says why', async () => {
    render(<TagsOfAForm />);

    await userEvent.type(screen.getByRole('textbox', { name: 'Tags' }), 'a{Enter}');

    expect(shownTags()).toEqual([]);
    expect(
      screen.getByText(
        '"a" is no tag: a tag has 2 to 10 letters or digits, words separated by single spaces.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Tags' })).toHaveAttribute('aria-invalid', 'true');
  });

  test('a character no tag has is said while it is typed', async () => {
    render(<TagsOfAForm />);

    await userEvent.type(screen.getByRole('textbox', { name: 'Tags' }), 'apple!');

    expect(screen.getByText(/"apple!" is no tag/)).toBeInTheDocument();
  });

  test('a tag the auction has is not added again', async () => {
    render(<TagsOfAForm first={['apple']} />);

    await userEvent.type(screen.getByRole('textbox', { name: 'Tags' }), 'Apple{Enter}');

    expect(shownTags()).toEqual(['apple']);
    expect(screen.getByText('"Apple" is already a tag of this auction.')).toBeInTheDocument();
  });

  test('a chip’s button removes its tag', async () => {
    render(<TagsOfAForm first={['apple', 'silver']} />);

    await userEvent.click(screen.getByRole('button', { name: 'Remove the tag "apple"' }));

    expect(shownTags()).toEqual(['silver']);
  });

  test('with fifteen tags nothing more can be typed', () => {
    render(<TagsOfAForm first={Array.from({ length: 15 }, (_, index) => `tag${index}`)} />);

    expect(screen.getByRole('textbox', { name: 'Tags' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add tag' })).toBeDisabled();
  });

  test('the backend’s refusal of the tags is shown on the field', () => {
    render(<TagsOfAForm first={['apple']} error="size must be between 0 and 15" />);

    expect(screen.getByText('size must be between 0 and 15')).toBeInTheDocument();
  });
});
