/** The calls of components and of the model lists, against the answers recorded from the backend. */
import { nameOf } from '../../wire';
import {
  createComponent,
  deleteComponent,
  getComponent,
  listComponents,
  updateComponent,
} from '../components';
import { propertyToSend } from '../definition-requests';
import { listDataTypes, listRulesOfDataType } from '../model';
import { metadataClientAnswering } from './recorded';

const COMPONENT = '6b2f7583847646b18de53727';
const PATH = `/api/v1/meta-data/components/${COMPONENT}`;

const brand = {
  name: 'brand',
  label: 'Brand',
  dataType: 'STRING' as const,
  validators: [{ type: 'NOT_BLANK' as const }],
};

test('a component is created with its properties as the names of their types, and answers its id and version', async () => {
  const { api, backend } = metadataClientAnswering('component-create-201.json');

  const created = await createComponent(api, {
    name: 'Lane fifty recorded component',
    properties: [brand],
  });

  expect(backend.onlyCall.method).toBe('POST');
  expect(backend.onlyCall.path).toBe('/api/v1/meta-data/components');
  expect(JSON.parse(backend.onlyCall.body ?? '').properties).toEqual([brand]);
  expect(created).toEqual({ id: COMPONENT, etag: '"0"' });
});

test('a component is read with its version: a group in properties, a list in items, to any depth', async () => {
  const { api } = metadataClientAnswering('component-get-200.json');

  const { data: component, etag } = await getComponent(api, COMPONENT);

  expect(etag).toBe('"0"');
  expect(component).toMatchObject({
    name: 'Lane fifty recorded component',
    description: 'A component recorded by lane fifty',
  });
  expect([...component.tags].sort()).toEqual(['lane 50', 'recorded']);
  const [brandRead, display, colours, accessories] = component.properties;
  expect(brandRead).toMatchObject({ name: 'brand', required: true, defaultValue: 'Apple' });
  expect(nameOf(display!.dataType)).toBe('GROUP');
  expect(display!.properties?.map((property) => property.name)).toEqual(['size', 'kind']);
  expect(nameOf(colours!.items!.dataType)).toBe('STRING');
  expect(nameOf(accessories!.items!.dataType)).toBe('GROUP');
  expect(accessories!.items!.properties?.map((property) => property.name)).toEqual([
    'name',
    'original',
    'box',
  ]);
});

test('what was read is sent back by its names, with the sentences the backend wrote', async () => {
  const { api } = metadataClientAnswering('component-get-200.json');
  const { data: component } = await getComponent(api, COMPONENT);

  const [brandToSend, display, colours] = component.properties.map(propertyToSend);

  expect(brandToSend).toEqual({
    name: 'brand',
    label: 'Brand',
    dataType: 'STRING',
    validators: [
      { type: 'NOT_BLANK', message: expect.stringContaining('must not be null') },
      { type: 'SIZE', message: 'Brand takes 2 to 40 characters', min: 2, max: 40 },
    ],
    attributes: { 'html:placeholder': 'Apple' },
    defaultValue: 'Apple',
  });
  expect(display).toMatchObject({
    dataType: 'GROUP',
    properties: [{ name: 'size' }, { name: 'kind' }],
  });
  expect(display).not.toHaveProperty('validators');
  expect(display).not.toHaveProperty('required');
  expect(colours).toMatchObject({
    dataType: 'LIST',
    validators: [{ type: 'SIZE', min: 0, max: 5 }],
    items: { dataType: 'STRING', validators: [{ type: 'NOT_BLANK' }] },
  });
});

test('a page of components is asked for with phrases, page, size and order', async () => {
  const { api, backend } = metadataClientAnswering('component-page-200.json');

  const page = await listComponents(api, {
    phrases: ['recorded'],
    page: 0,
    size: 20,
    sort: ['name,asc'],
  });

  expect(backend.onlyCall.path).toBe('/api/v1/meta-data/components');
  expect(backend.onlyCall.search).toBe('?phrases=recorded&page=0&size=20&sort=name%2Casc');
  expect(page.content.map((component) => component.id)).toEqual([COMPONENT]);
  expect(page.content[0]?.properties).toHaveLength(4);
  expect(page.page.totalRecords).toBe(1);
});

test('a name another component has is a conflict that names no field', async () => {
  const { api } = metadataClientAnswering('component-create-409-name.json');

  const refusal = createComponent(api, {
    name: 'Lane fifty recorded component',
    properties: [brand],
  });

  await expect(refusal).rejects.toMatchObject({
    status: 409,
    code: 'conflict',
    detail: 'A component with this name already exists',
    violations: [],
  });
});

test('a broken rule of a property is named by its place in the properties', async () => {
  const { api } = metadataClientAnswering('component-create-400.json');

  const refusal = createComponent(api, { name: 'Lane fifty refused component', properties: [] });

  await expect(refusal).rejects.toHaveProperty(
    'violations',
    expect.arrayContaining([
      expect.objectContaining({ field: 'properties[0].name' }),
      expect.objectContaining({ field: 'properties[0].label', message: 'must not be empty' }),
      expect.objectContaining({ field: 'properties[1].validators[0].sizeRangeValid' }),
      expect.objectContaining({ field: 'properties[2].shapeValid' }),
      expect.objectContaining({ field: 'propertyNamesUnique' }),
    ]),
  );
});

test('a regular expression the backend cannot read is refused without a field', async () => {
  const { api } = metadataClientAnswering('component-create-400-regex.json');

  const refusal = createComponent(api, { name: 'Lane fifty refused component', properties: [] });

  await expect(refusal).rejects.toMatchObject({
    status: 400,
    code: 'http-message-not-readable-exception',
    violations: [],
  });
});

test('a change sends the version it was made from and answers the next; an older version is refused', async () => {
  const { api, backend } = metadataClientAnswering(
    'component-patch-200.json',
    'component-patch-409-changed.json',
  );

  const saved = await updateComponent(
    api,
    COMPONENT,
    { description: 'A changed description' },
    '"0"',
  );

  const [change] = backend.requests;
  expect(change).toMatchObject({ method: 'PATCH', path: PATH });
  expect(change?.headers.get('If-Match')).toBe('"0"');
  expect(JSON.parse(change?.body ?? '')).toEqual({ description: 'A changed description' });
  expect(saved.etag).toBe('"1"');

  await expect(
    updateComponent(api, COMPONENT, { description: 'Another description' }, '"0"'),
  ).rejects.toMatchObject({ status: 409, code: 'resource-changed' });
});

test('the tags are removed only when something else is sent with them', async () => {
  const { api } = metadataClientAnswering(
    'component-patch-400-tags-alone.json',
    'component-patch-200-tags-with-name.json',
  );

  await expect(updateComponent(api, COMPONENT, { tags: [] }, '"1"')).rejects.toMatchObject({
    status: 400,
    code: 'empty-update-request',
  });

  const saved = await updateComponent(
    api,
    COMPONENT,
    { tags: [], name: 'Lane fifty recorded component' },
    '"1"',
  );
  expect(saved.etag).toBe('"2"');
});

test('a delete of a component that is gone says so', async () => {
  const { api, backend } = metadataClientAnswering(
    'component-delete-200.json',
    'component-delete-404.json',
  );

  await deleteComponent(api, COMPONENT);
  expect(backend.requests[0]).toMatchObject({ method: 'DELETE', path: PATH });

  await expect(deleteComponent(api, COMPONENT)).rejects.toMatchObject({
    status: 404,
    code: 'component-not-found',
  });
});

test('the data types and the rules of one are read as names with the platform’s words', async () => {
  const { api, backend } = metadataClientAnswering(
    'data-types-200.json',
    'data-type-rules-string-200.json',
  );

  const dataTypes = await listDataTypes(api);
  const rules = await listRulesOfDataType(api, 'STRING');

  expect(dataTypes).toHaveLength(26);
  expect(dataTypes[0]).toEqual({ name: 'BOOLEAN', label: 'Yes/No (True or False)' });
  expect(dataTypes.slice(-2).map((dataType) => dataType.name)).toEqual(['GROUP', 'LIST']);
  expect(backend.requests[1]?.path).toBe('/api/v1/meta-data/model/data-types/STRING/validators');
  expect(rules.map((rule) => rule.name)).toEqual([
    'NOT_NULL',
    'SIZE',
    'EMAIL',
    'NOT_EMPTY',
    'NOT_BLANK',
    'REGEX_PATTERN',
    'URL',
    'ONE_OF',
  ]);
});
