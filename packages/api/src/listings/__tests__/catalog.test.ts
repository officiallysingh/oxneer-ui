/** The save of a listing's catalogue values, against recorded answers. */
import { isApiProblem } from '../../problem';
import { saveListingCatalogueValues } from '../catalog';
import { listingsClientAnswering } from './recorded';

const ID = '6b2f8e47847646b18de62337';
const CATALOGUE = '6b2f8e47847646b18de62339';

describe('the catalogue values of a listing', () => {
  test('are saved whole, by property name, for one revision of the catalogue and with the listing’s version', async () => {
    const { api, backend } = listingsClientAnswering('listing-catalogue-save-200.json');
    const values = { brand: 'Nokia', year: 2021, colour: 'Blue' };

    const saved = await saveListingCatalogueValues(
      api,
      ID,
      { typeId: CATALOGUE, revision: 2, values },
      '"4"',
    );

    expect(backend.onlyCall.method).toBe('PATCH');
    expect(backend.onlyCall.path).toBe(`/api/v1/listings/${ID}`);
    expect(backend.onlyCall.headers.get('If-Match')).toBe('"4"');
    expect(JSON.parse(backend.onlyCall.body ?? '')).toEqual({
      properties: { typeId: CATALOGUE, revision: 2, values },
    });
    expect(saved.etag).toBe('"5"');
  });

  test('a refused value is named by the path of its property', async () => {
    const { api } = listingsClientAnswering('listing-catalogue-save-400.json');

    const refusal = await saveListingCatalogueValues(
      api,
      ID,
      { typeId: CATALOGUE, revision: 2, values: { brand: '', year: 'abc' } },
      '"4"',
    ).catch((error: unknown) => error);

    if (!isApiProblem(refusal)) throw new Error('The refusal is no problem of the API.');
    expect(refusal.code).toBe('validation-exception');
    const sentenceOf = (field: string) =>
      refusal.violations.find((violation) => violation.field === field)?.message;
    expect(sentenceOf('brand')).toBe('Enter the brand');
    expect(sentenceOf('colour')).toBe('Enter the colour');
    expect(sentenceOf('year')).toContain('must be a Whole Number');
  });

  test('a revision the catalogue does not have is refused', async () => {
    const { api } = listingsClientAnswering('listing-catalogue-save-404-revision.json');

    const refusal = await saveListingCatalogueValues(
      api,
      ID,
      { typeId: CATALOGUE, revision: 7, values: { brand: 'Nokia' } },
      '"4"',
    ).catch((error: unknown) => error);

    expect(isApiProblem(refusal) && refusal.code).toBe('managed-type-revision-not-found');
  });

  test('a form is no catalogue', async () => {
    const { api } = listingsClientAnswering('listing-catalogue-save-409-kind.json');

    const refusal = await saveListingCatalogueValues(
      api,
      ID,
      { typeId: 'a-form', revision: 1, values: {} },
      '"4"',
    ).catch((error: unknown) => error);

    expect(isApiProblem(refusal) && refusal.code).toBe('managed-type-kind-mismatch');
  });
});
