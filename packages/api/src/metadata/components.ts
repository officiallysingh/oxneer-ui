/**
 * Components: named groups of properties an administrator keeps to put into a catalogue or a
 * form. A component is copied into the type that takes it; nothing refers to it afterwards.
 *
 * Reading needs `templates.components.read`; creating, changing and deleting each their own
 * permission. A change carries the version the component was read at.
 */
import type { Api } from '../client';
import type { PropertyDefinition } from '../definitions';
import type { operations } from '../generated/schema';
import type { Schemas } from '../types';
import { dataOf, versioned, written, type Versioned, type Written } from '../versioned';
import type { Page } from '../wire';
import type { PropertyDefinitionToSend } from './definition-requests';

/** A component as the backend answers it. */
export interface Component {
  id: string;
  name: string;
  /** Null when the component was saved without one. */
  description: string | null;
  /** A set: the backend promises no order. */
  tags: string[];
  properties: PropertyDefinition[];
}

/**
 * `phrases` are looked for in the name, the description and the tags, each as it is typed.
 * `sort` takes `name` only.
 */
export type ComponentQuery = NonNullable<operations['get-components-page']['parameters']['query']>;

/**
 * `name` takes 3 to 50 characters and no other component has it; `description`, when given, 5 to
 * 255; at most 5 `tags`, each 2 to 10 letters or digits in words; at least one property.
 */
export interface ComponentCreation {
  name: string;
  description?: string;
  tags?: string[];
  properties: PropertyDefinitionToSend[];
}

/**
 * Only what is sent changes. `properties` replace all the component has. A description cannot be
 * removed, and `tags: []` alone is refused as a change of nothing: it removes the tags only when
 * something else is sent with it (BF-50-09).
 */
export type ComponentChange = Partial<ComponentCreation>;

function componentOf(answered: Schemas['ComponentVM']): Component {
  return {
    id: answered.id ?? '',
    name: answered.name ?? '',
    description: answered.description ?? null,
    tags: answered.tags ?? [],
    properties: answered.properties ?? [],
  };
}

/** One page of the components, each with its properties. */
export async function listComponents(
  api: Api,
  query: ComponentQuery = {},
): Promise<Page<Component>> {
  const answer = await api.GET('/api/v1/meta-data/components', { params: { query } });
  const page = dataOf(answer);
  return { ...page, content: (page.content ?? []).map(componentOf) } as Page<Component>;
}

/** A component with its version. 404 `component-not-found` when it is gone. */
export async function getComponent(api: Api, id: string): Promise<Versioned<Component>> {
  const answer = await api.GET('/api/v1/meta-data/components/{id}', {
    params: { path: { id } },
  });
  const read = versioned(answer);
  return { data: componentOf(read.data), etag: read.etag };
}

/**
 * 409 `conflict` when another component has the name. A broken rule of a property is a 400 that
 * names it by its place (`properties[0].name`); a regular expression the backend cannot read is
 * a 400 `http-message-not-readable-exception` that names nothing.
 */
export async function createComponent(api: Api, component: ComponentCreation): Promise<Written> {
  const answer = await api.POST('/api/v1/meta-data/components', {
    // The generated type is the answer's form of a definition (see `definition-requests.ts`).
    body: component as unknown as Schemas['ComponentCreationRQ'],
  });
  return written(answer);
}

/** `ifMatch` is the `ETag` the component was read at. 409 `resource-changed` when it is not the newest. */
export async function updateComponent(
  api: Api,
  id: string,
  change: ComponentChange,
  ifMatch: string,
): Promise<Written> {
  const answer = await api.PATCH('/api/v1/meta-data/components/{id}', {
    params: { path: { id }, header: { 'If-Match': ifMatch } },
    body: change as unknown as Schemas['ComponentUpdationRQ'],
  });
  return written(answer);
}

/** What was built from the component keeps its copy of the properties. */
export async function deleteComponent(api: Api, id: string): Promise<void> {
  await api.DELETE('/api/v1/meta-data/components/{id}', { params: { path: { id } } });
}
