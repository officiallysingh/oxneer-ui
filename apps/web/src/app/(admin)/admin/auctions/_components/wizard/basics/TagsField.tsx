'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { Badge, Button } from '@oxneer/ui';

import { MAX_TAGS, tagCannotBeAdded, tagProblemWhileTyping } from '../../../_lib/wizard/basics';
import { Field, inputClass } from '../ui/wizard-ui';

/**
 * The auction's tags: typed one by one, each checked against the backend's rule as it is
 * added, shown as chips that can be removed. The list is saved whole with the screen.
 */
export function TagsField({
  tags,
  onChange,
  error,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
  /** The backend's sentence when it refused the tags. */
  error?: string;
}) {
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const full = tags.length >= MAX_TAGS;

  const type = (text: string) => {
    setTyped(text);
    setProblem(tagProblemWhileTyping(text));
  };

  const add = () => {
    // Words are separated by single spaces, so the spaces typed around and between them are tidied.
    const tag = typed.trim().replace(/\s+/g, ' ');
    if (!tag) return;
    const whyNot = tagCannotBeAdded(tag, tags);
    if (whyNot) {
      setProblem(whyNot);
      return;
    }
    onChange([...tags, tag]);
    setTyped('');
    setProblem(null);
  };

  const remove = (tag: string) => onChange(tags.filter((existing) => existing !== tag));

  return (
    <Field
      label="Tags"
      htmlFor="tags"
      optional
      className="mt-3"
      error={problem ?? error}
      hint={`Up to ${MAX_TAGS}, each 2 to 10 letters or digits. Press Enter to add one.`}
    >
      {tags.length > 0 && (
        <ul aria-label="Tags of this auction" className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li key={tag}>
              <Badge variant="secondary" data-slot="tag" className="gap-1 py-0.5 pl-2.5 pr-1">
                {tag}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-5 w-5 rounded-full"
                  aria-label={`Remove the tag "${tag}"`}
                  onClick={() => remove(tag)}
                >
                  <X className="h-3 w-3" aria-hidden />
                </Button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
      <div className="flex max-w-md gap-2">
        <input
          id="tags"
          value={typed}
          disabled={full}
          aria-invalid={Boolean(problem ?? error)}
          onChange={(event) => type(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ',') return;
            event.preventDefault();
            add();
          }}
          placeholder={full ? `${MAX_TAGS} tags is the most` : 'e.g. apple'}
          className={inputClass}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={full || !typed.trim()}
          onClick={add}
        >
          Add tag
        </Button>
      </div>
    </Field>
  );
}
