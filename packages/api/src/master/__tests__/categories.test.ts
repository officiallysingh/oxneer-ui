/** The category calls, against the answers recorded from the backend. */
import {
  createCategory,
  createSubCategory,
  deleteCategory,
  deleteSubCategory,
  listCategories,
  updateCategory,
  updateSubCategory,
} from '../categories';
import { masterClientAnswering } from './recorded';

const CATEGORY = '6b2f6920847646b18de4bcaa';
const OTHER_CATEGORY = '6b2f6921847646b18de4bcb0';
const SUB_CATEGORY = '6b2f6921847646b18de4bcae';

describe('categories', () => {
  test('the list is read without a search: the backend takes none', async () => {
    const { api, backend } = masterClientAnswering('categories-200.json');

    const categories = await listCategories(api);

    expect(backend.onlyCall.path).toBe('/api/v1/master/categories');
    expect(backend.onlyCall.search).toBe('');
    expect(categories.map((category) => category.name)).toEqual([
      'Electronics',
      'Lane Fifty Recorded Goods',
      'Lane Fifty Recorded Other',
    ]);
    // An icon is the name of one of the app's icons, or an emoji; a category may have none.
    expect(categories.map((category) => category.icon)).toEqual(['FaKeyboard', 'FaBox', undefined]);
  });

  test('a created category answers its id', async () => {
    const { api, backend } = masterClientAnswering('category-create-201.json');

    const created = await createCategory(api, { name: 'Lane Fifty Recorded', icon: 'FaBox' });

    expect(backend.onlyCall.method).toBe('POST');
    expect(JSON.parse(backend.onlyCall.body)).toEqual({
      name: 'Lane Fifty Recorded',
      icon: 'FaBox',
    });
    expect(created.id).toBe(CATEGORY);
  });

  test('a name another category has, in whatever case, is a conflict that names no field', async () => {
    const { api } = masterClientAnswering('category-create-409-conflict.json');

    await expect(createCategory(api, { name: 'lane fifty recorded' })).rejects.toMatchObject({
      status: 409,
      code: 'conflict',
      violations: [],
    });
  });

  test('a name of one letter and an icon of one character are refused at their fields', async () => {
    const { api } = masterClientAnswering('category-create-400.json');

    const refusal = createCategory(api, { name: 'x', icon: '⌚' });

    await expect(refusal).rejects.toMatchObject({ status: 400 });
    await expect(refusal).rejects.toHaveProperty(
      'violations',
      expect.arrayContaining([
        { field: 'name', message: 'size must be between 2 and 100' },
        { field: 'icon', message: 'size must be between 2 and 255' },
      ]),
    );
  });

  test('a change sends only what changes, and no version: a category has none', async () => {
    const { api, backend } = masterClientAnswering('category-patch-200.json');

    await updateCategory(api, CATEGORY, { name: 'Lane Fifty Recorded Goods' });

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe(`/api/v1/master/categories/${CATEGORY}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBeNull();
    expect(JSON.parse(backend.onlyCall.body)).toEqual({ name: 'Lane Fifty Recorded Goods' });
  });

  test('a change of nothing is refused', async () => {
    const { api } = masterClientAnswering('category-patch-400-empty.json');

    await expect(updateCategory(api, CATEGORY, {})).rejects.toMatchObject({
      status: 400,
      code: 'empty-update-request',
    });
  });

  test('a delete of a category that is gone says so', async () => {
    const { api, backend } = masterClientAnswering(
      'category-delete-200.json',
      'category-delete-404.json',
    );

    await deleteCategory(api, CATEGORY);
    await expect(deleteCategory(api, CATEGORY)).rejects.toMatchObject({
      status: 404,
      code: 'category-not-found',
    });
    const deletes = backend.requests.filter((request) => request.method === 'DELETE');
    expect(deletes.map((request) => request.path)).toEqual([
      `/api/v1/master/categories/${CATEGORY}`,
      `/api/v1/master/categories/${CATEGORY}`,
    ]);
  });
});

describe('sub-categories', () => {
  test('one is created under its category', async () => {
    const { api, backend } = masterClientAnswering('sub-category-create-201.json');

    const created = await createSubCategory(api, CATEGORY, { name: 'Lane Fifty Recorded Sub' });

    expect(backend.onlyCall.path).toBe(`/api/v1/master/categories/${CATEGORY}/sub-categories`);
    expect(created.id).toBe(SUB_CATEGORY);
  });

  test('a change can rename it and move it to another category', async () => {
    const { api, backend } = masterClientAnswering('sub-category-patch-200.json');

    await updateSubCategory(api, SUB_CATEGORY, {
      name: 'Lane Fifty Recorded Part',
      categoryId: OTHER_CATEGORY,
    });

    expect(backend.onlyCall.path).toBe(`/api/v1/master/sub-categories/${SUB_CATEGORY}`);
    expect(JSON.parse(backend.onlyCall.body)).toEqual({
      name: 'Lane Fifty Recorded Part',
      categoryId: OTHER_CATEGORY,
    });
  });

  test('a move to a category that does not exist is refused', async () => {
    const { api } = masterClientAnswering('sub-category-patch-404-category.json');

    await expect(
      updateSubCategory(api, SUB_CATEGORY, { categoryId: '000000000000000000000000' }),
    ).rejects.toMatchObject({ status: 404, code: 'category-not-found' });
  });

  test('one is deleted by its id', async () => {
    const { api, backend } = masterClientAnswering('sub-category-delete-200.json');

    await deleteSubCategory(api, SUB_CATEGORY);

    expect(backend.onlyCall.method).toBe('DELETE');
    expect(backend.onlyCall.path).toBe(`/api/v1/master/sub-categories/${SUB_CATEGORY}`);
  });
});
