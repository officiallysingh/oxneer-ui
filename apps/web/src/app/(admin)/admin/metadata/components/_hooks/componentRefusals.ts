import { listComponents } from '@oxneer/api';

import { api } from '@/lib/api';

import {
  namingWhatIsTaken,
  type FoundTemplate,
  type SentUniqueFields,
} from '../../_hooks/templateRefusals';
import { componentsQuery } from '../_lib/components-list';

async function findComponents(words: string): Promise<FoundTemplate[]> {
  const page = await listComponents(api, componentsQuery(words, 0));
  return page.content;
}

/**
 * The refusal of a component's save, with the taken field named where the backend names none
 * (BF-50-09). `ownId` is the component being changed.
 */
export function namingTheTakenField(
  refusal: unknown,
  sent: SentUniqueFields,
  ownId?: string,
): Promise<unknown> {
  return namingWhatIsTaken(refusal, sent, findComponents, 'component', ownId);
}
