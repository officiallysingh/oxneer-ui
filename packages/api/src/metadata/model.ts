/** What a definition can be built from: the data types, and the rules each of them takes. */
import type { Api } from '../client';
import type { DataTypeName, PropertyRuleName } from '../definitions';
import { dataOf } from '../versioned';
import { labelOf, nameOf, type Labelled } from '../wire';

/** A data type or a rule: the name a request sends, and the platform's words for it. */
export interface Named<Name extends string> {
  name: Name;
  label: string;
}

function namedOf<Name extends string>(pairs: unknown): Named<Name>[] {
  return (pairs as Labelled<Name>[]).map((pair) => ({ name: nameOf(pair), label: labelOf(pair) }));
}

/** Every data type, in the platform's order. Any signed-in user reads it. */
export async function listDataTypes(api: Api): Promise<Named<DataTypeName>[]> {
  return namedOf(dataOf(await api.GET('/api/v1/meta-data/model/data-types')));
}

/** The rules a property of the data type takes. None for a `GROUP`. */
export async function listRulesOfDataType(
  api: Api,
  dataType: DataTypeName,
): Promise<Named<PropertyRuleName>[]> {
  const answer = await api.GET('/api/v1/meta-data/model/data-types/{dataType}/validators', {
    params: { path: { dataType } },
  });
  return namedOf(dataOf(answer));
}
