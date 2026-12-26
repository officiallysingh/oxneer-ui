import { ApiProblem, isApiProblem } from '@oxneer/api';

/** What of a save can be taken by another template. */
export interface SentUniqueFields {
  name?: string;
  description?: string;
}

/** A template as a search answers it, as far as this needs it. */
export interface FoundTemplate {
  id: string;
  name: string;
  description: string | null;
}

/** The templates the backend finds for some words: those that hold all of them. */
export type FindTemplates = (words: string) => Promise<FoundTemplate[]>;

/** The backend takes five phrases in a search; a sixth is answered 400. */
const WORDS_SEARCHED = 5;

/**
 * The words to look a text up by: its longest words of letters and digits in any script, each
 * once, in the order of the text. The longest, since a long word is held by fewer templates.
 */
export function searchWordsOf(text: string): string {
  const words = [...new Set(text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])];
  const longestFirst = [...words].sort((word, other) => other.length - word.length);
  const searched = new Set(longestFirst.slice(0, WORDS_SEARCHED));
  return words.filter((word) => searched.has(word)).join(' ');
}

/**
 * The refusal of a save, with the taken field named where the backend names none.
 *
 * No two templates share a name, whatever the case, or a description. Either is answered 409
 * `conflict` without a field (BF-50-09), and the templates are too many to read them all and
 * check before sending. So the backend is asked: when another template has the name, the name is
 * the taken field; when another has the description, the description. When neither is found (a
 * deleted catalogue keeps its name and is in no list, BF-50-10) the refusal is told as it came.
 * `ownId` is the template being changed, which is not its own duplicate; `what` is what the
 * templates are called: "component", "catalogue or form".
 */
export async function namingWhatIsTaken(
  refusal: unknown,
  sent: SentUniqueFields,
  find: FindTemplates,
  what: string,
  ownId?: string,
): Promise<unknown> {
  if (!isApiProblem(refusal) || !refusal.is('conflict')) return refusal;

  try {
    const others = async (text: string) => {
      const found = await find(searchWordsOf(text));
      return found.filter((template) => template.id !== ownId);
    };
    const name = sent.name?.trim().toLowerCase();
    if (name && (await others(name)).some((other) => other.name.toLowerCase() === name)) {
      return naming(refusal, 'name', `Another ${what} has this name`);
    }
    const description = sent.description?.trim();
    if (
      description &&
      (await others(description)).some((other) => other.description === description)
    ) {
      return naming(
        refusal,
        'description',
        `Another ${what} has this description: word it differently`,
      );
    }
  } catch {
    // The templates could not be read: the refusal is told as it came.
  }
  return refusal;
}

function naming(refusal: ApiProblem, field: keyof SentUniqueFields, message: string): ApiProblem {
  return new ApiProblem({
    status: refusal.status,
    code: refusal.code,
    title: refusal.title,
    detail: refusal.detail,
    violations: [{ field, message }],
  });
}
