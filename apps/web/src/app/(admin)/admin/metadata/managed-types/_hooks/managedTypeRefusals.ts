import { listManagedTypes } from '@oxneer/api';

import { api } from '@/lib/api';

import {
  namingWhatIsTaken,
  type FoundTemplate,
  type SentUniqueFields,
} from '../../_hooks/templateRefusals';
import { pageQueryOf } from '../../_lib/list-query';

/** Of both kinds: no catalogue has the name or the description of a form, and no form a catalogue's. */
async function findManagedTypes(words: string): Promise<FoundTemplate[]> {
  const page = await listManagedTypes(api, pageQueryOf(words, 0));
  return page.content;
}

/**
 * The refusal of a managed type's save, with the taken field named where the backend names none
 * (BF-50-09). `ownId` is the type being changed.
 */
export function namingTheTakenField(
  refusal: unknown,
  sent: SentUniqueFields,
  ownId?: string,
): Promise<unknown> {
  return namingWhatIsTaken(refusal, sent, findManagedTypes, 'catalogue or form', ownId);
}
