/**
 * The model lists of the auction setup: the choices a screen offers, each a name with the
 * platform's label. A screen writes no such list itself.
 */
import type { Api } from '../client';
import { dataOf } from '../versioned';
import type { Labelled } from '../wire';
import type { EntryCloseTypeName } from './status';

export type EntryCloseType = Labelled<EntryCloseTypeName>;

/** The three answers to "until when can people enter?", each with the platform's sentence. */
export async function listEntryCloseTypes(api: Api): Promise<EntryCloseType[]> {
  const answer = await api.GET('/api/v1/auctions/model/entry-close-types');
  return dataOf(answer) as EntryCloseType[];
}
