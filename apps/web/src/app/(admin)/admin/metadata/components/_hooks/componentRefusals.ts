import { ApiProblem, isApiProblem, listComponents, type Component } from '@oxneer/api';

import { api } from '@/lib/api';

import { componentsQuery } from '../_lib/components-list';

/** What of a save can be taken by another component. */
interface SentUniqueFields {
  name?: string;
  description?: string;
}

/** The components the backend finds for a name: those that hold all of its words. */
type FindByName = (name: string) => Promise<Component[]>;

async function findByName(name: string): Promise<Component[]> {
  const page = await listComponents(api, componentsQuery(name, 0));
  return page.content;
}

/**
 * The refusal of a save, with the taken field named where the backend names none.
 *
 * No two components share a name, whatever the case, or a description. Either is answered 409
 * `conflict` without a field (BF-50-09), and the components are too many to read them all and
 * check before sending. So the backend is asked for the name: when another component has it, the
 * name is the taken field; when none has, it is the description, the only other unique field.
 * `ownId` is the component being changed, which is not its own duplicate.
 */
export async function namingWhatIsTaken(
  refusal: unknown,
  sent: SentUniqueFields,
  find: FindByName = findByName,
  ownId?: string,
): Promise<unknown> {
  if (!isApiProblem(refusal) || !refusal.is('conflict')) return refusal;

  try {
    if (sent.name && (await isNameTaken(sent.name, find, ownId))) {
      return naming(refusal, 'name', 'Another component has this name');
    }
  } catch {
    // The components could not be read: the refusal is told as it came.
    return refusal;
  }
  if (!sent.description) return refusal;
  return naming(
    refusal,
    'description',
    'Another component has this description: word it differently',
  );
}

async function isNameTaken(name: string, find: FindByName, ownId?: string): Promise<boolean> {
  const wanted = name.trim().toLowerCase();
  const found = await find(name);
  return found.some(
    (component) => component.id !== ownId && component.name.toLowerCase() === wanted,
  );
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
