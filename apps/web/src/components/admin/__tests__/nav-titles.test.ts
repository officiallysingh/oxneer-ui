import { resolveTitle } from '../nav-config';

describe('the title of a page under Categories', () => {
  test.each([
    ['/admin/master/categories/new', 'Add category'],
    ['/admin/master/categories/c1/edit', 'Edit category'],
    ['/admin/master/categories/c1/subcategories/new', 'Add sub-category'],
    ['/admin/master/categories/c1/subcategories/s1/edit', 'Edit sub-category'],
  ])('%s is "%s"', (path, title) => {
    expect(resolveTitle(path).label).toBe(title);
  });
});
