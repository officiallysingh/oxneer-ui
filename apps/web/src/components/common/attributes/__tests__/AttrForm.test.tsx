/**
 * The form of a definition, on definitions, a refusal and a saved record the backend answered.
 * The calls are mocked here; the form is filled against the backend itself in the browser check.
 */
import { useEffect, useState, type ReactElement } from 'react';
import {
  deleteFile,
  getCityOfPinCode,
  getFile,
  listAreasOfPinCode,
  problemOfAnswer,
  propertyFilesOfListing,
  uploadFile,
  type City,
  type DefinitionRevision,
  type PropertyDefinition,
  type StoredFile,
} from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { TooltipProvider } from '@oxneer/ui';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  asMap,
  propertyErrorsOf,
  valuesToSend,
  type PropertyErrors,
  type PropertyValues,
} from '@/lib/attributes/form-values';
import { createQueryClient } from '@/lib/query-client';

import { AttrForm, AttrFormSkeleton } from '../AttrForm';
import { useAttrForm } from '../AttrFormContext';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getFile: jest.fn(),
  uploadFile: jest.fn(),
  deleteFile: jest.fn(),
  getCityOfPinCode: jest.fn(),
  listAreasOfPinCode: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ API_URL: 'http://backend.test', api: {} }));
// The map is loaded in the browser only; the form's part in it is passing the value through.
jest.mock('@/components/common/admin/CoordinatesMapField', () => ({
  CoordinatesMapField: ({ onChange }: { onChange: (value: unknown) => void }) => (
    <button type="button" onClick={() => onChange({ latitude: 18.93, longitude: 72.83 })}>
      Pick on the map
    </button>
  ),
}));

const readFile = jest.mocked(getFile);
const sendUpload = jest.mocked(uploadFile);
const sendDelete = jest.mocked(deleteFile);
const readCity = jest.mocked(getCityOfPinCode);
const readAreas = jest.mocked(listAreasOfPinCode);

function propertiesOfAnswer(file: string): PropertyDefinition[] {
  return (recordedAnswer(file).body as DefinitionRevision).properties ?? [];
}

const form = propertiesOfAnswer('217-definition-form-revision.json');
const catalogue = propertiesOfAnswer('212-definition-catalogue-revision.json');
const savedValues = (
  recordedAnswer('229-listing-with-values.json').body as { properties: { values: PropertyValues } }
).properties.values;
const storedFile = recordedAnswer('227-listing-property-file.json').body as StoredFile;
const place = propertyFilesOfListing('6b2d049372f8aec7728feeb1');

function refusedErrors(): PropertyErrors {
  const answer = recordedAnswer('225-listing-values-refused.json');
  return propertyErrorsOf(problemOfAnswer(answer.status, answer.body).violations).errors;
}

function named(properties: PropertyDefinition[], name: string): PropertyDefinition {
  const property = properties.find((candidate) => candidate.name === name);
  if (!property) throw new Error(`The recorded definition has no property ${name}`);
  return property;
}

/** The property with attributes the designer could have written. */
function withAttributes(property: PropertyDefinition, attributes: Record<string, string>) {
  return { ...property, attributes: { ...property.attributes, ...attributes } };
}

function show(ui: ReactElement) {
  const client = createQueryClient(() => ({
    sessionEnded: jest.fn(),
    notSignedIn: jest.fn(),
    passwordChangeRequired: jest.fn(),
    accessDenied: jest.fn(),
    changedAtTheSameMoment: jest.fn(),
  }));
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>{ui}</TooltipProvider>
    </QueryClientProvider>,
  );
}

interface FilledProps {
  definitions: PropertyDefinition[];
  initial?: PropertyValues;
  errors?: PropertyErrors;
  withFiles?: boolean;
  disabled?: boolean;
}

/** The values the form holds now, for the test to read. */
const holder: { values: PropertyValues } = { values: {} };
const held = () => holder.values;

/** A screen as it uses the form: it keeps the values. */
function Filled({ definitions, initial = {}, errors, withFiles = false, disabled }: FilledProps) {
  const [values, setValues] = useState(initial);
  useEffect(() => {
    holder.values = values;
  });
  return (
    <AttrForm
      definitions={definitions}
      values={values}
      onChange={setValues}
      errors={errors}
      filePlace={withFiles ? place : null}
      disabled={disabled}
    />
  );
}

const sectionOf = (title: string) =>
  screen
    .getByText(title, { selector: '[data-slot="attr-field-section"] span' })
    .closest('section')!;

const fieldAt = (path: string) =>
  document.querySelector<HTMLElement>(`[data-slot="attr-field"][data-path="${path}"]`)!;

beforeAll(() => {
  // What a dropdown of Radix asks of the browser and jsdom does not have.
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => {};
});

beforeEach(() => {
  jest.clearAllMocks();
  holder.values = {};
  readAreas.mockResolvedValue([]);
});

describe('the fields of a definition', () => {
  test('one for every property, under its label, in the order of the definition', () => {
    show(<Filled definitions={form} />);

    const labels = [
      'Occupation',
      'Work email',
      'Years of experience',
      'Annual turnover',
      'Registered dealer?',
      'Dealer category',
      'Dealing since',
      'Trade licence',
      'Office address',
      'Warehouse location',
      'Company',
      'Brands dealt in',
      'Trade references',
    ];
    const recorded = form.map((property) => property.label);
    expect(recorded).toEqual(labels);
    for (const label of labels) expect(screen.getAllByText(label).length).toBeGreaterThan(0);
  });

  test('a required property is marked, another is not', () => {
    show(<Filled definitions={[named(form, 'occupation'), named(form, 'email')]} />);

    expect(screen.getByRole('textbox', { name: /Occupation/ })).toBeRequired();
    expect(screen.getByRole('textbox', { name: /Work email/ })).not.toBeRequired();
  });

  test("the designer's placeholder and the rule's longest length reach the input", () => {
    show(<Filled definitions={[named(form, 'occupation')]} />);

    const input = screen.getByRole('textbox', { name: /Occupation/ });
    expect(input).toHaveAttribute('placeholder', 'For example: Trader');
    expect(input).toHaveAttribute('maxlength', '60');
  });

  test('a definition without properties says so', () => {
    show(<Filled definitions={[]} />);

    expect(screen.getByText('This form has no fields.')).toBeInTheDocument();
  });

  test('a saved record is shown in its fields', () => {
    readFile.mockResolvedValue(storedFile);
    show(<Filled definitions={catalogue} initial={savedValues} withFiles />);

    expect(screen.getByRole('textbox', { name: /Brand/ })).toHaveValue('Apple');
    expect(screen.getByRole('spinbutton', { name: /Price when new/ })).toHaveValue(79900.5);
    expect(within(fieldAt('boxed')).getByRole('radio', { name: 'Yes' })).toBeChecked();
    expect(screen.getByLabelText(/Bought in/)).toHaveValue('2025-11');
    expect(screen.getByRole('spinbutton', { name: 'Warranty left, years' })).toHaveValue(1);
    expect(screen.getByRole('spinbutton', { name: 'Warranty left, months' })).toHaveValue(6);
    expect(within(sectionOf('Display')).getByRole('spinbutton')).toHaveValue(6.1);
    expect(screen.getByRole('textbox', { name: 'Colours 2' })).toHaveValue('Silver');
    expect(within(sectionOf('Accessories')).getAllByRole('textbox')[1]).toHaveValue('Case');
    expect(screen.getByRole('textbox', { name: /PIN code/ })).toHaveValue('400001');
  });

  test('a saved record that is shown and not touched is sent as it was', () => {
    readFile.mockResolvedValue(storedFile);
    show(<Filled definitions={catalogue} initial={savedValues} withFiles />);

    expect(valuesToSend(catalogue, held())).toEqual(savedValues);
  });

  test('everything is locked while the form is disabled', () => {
    show(<Filled definitions={catalogue} initial={savedValues} disabled />);

    for (const input of screen.getAllByRole('textbox')) expect(input).toBeDisabled();
    for (const input of screen.getAllByRole('spinbutton')) expect(input).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Add item/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull();
  });

  test('a skeleton stands in while the definition is read', () => {
    const { container } = render(<AttrFormSkeleton fields={3} />);

    expect(container.querySelectorAll('[data-slot="attr-form-skeleton"] > div')).toHaveLength(3);
  });

  test('a field outside of a form says what is missing', () => {
    function Lost() {
      useAttrForm();
      return null;
    }
    jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<Lost />)).toThrow('useAttrForm is used outside of <AttrForm>');
  });
});

describe('filling the form: the value is a map by property name', () => {
  test('a text', async () => {
    const user = userEvent.setup();
    show(<Filled definitions={form} />);

    await user.type(screen.getByRole('textbox', { name: /Occupation/ }), 'Trader');

    expect(held()).toEqual({ occupation: 'Trader' });
  });

  test('a text that is emptied again is no value', async () => {
    const user = userEvent.setup();
    show(<Filled definitions={form} initial={{ occupation: 'T' }} />);

    await user.clear(screen.getByRole('textbox', { name: /Occupation/ }));

    expect(held()).toEqual({ occupation: undefined });
    expect(valuesToSend([named(form, 'occupation')], held())).toEqual({});
  });

  test('a whole number is kept as a number, money as it was typed', async () => {
    const user = userEvent.setup();
    show(<Filled definitions={form} />);

    await user.type(screen.getByRole('spinbutton', { name: /Years of experience/ }), '12');
    await user.type(screen.getByRole('spinbutton', { name: /Annual turnover/ }), '250000.50');

    expect(held()).toEqual({ experience: 12, turnover: '250000.50' });
  });

  test("a number's smallest and largest come from its rules", () => {
    show(<Filled definitions={[named(form, 'experience')]} />);

    const input = screen.getByRole('spinbutton', { name: /Years of experience/ });
    expect(input).toHaveAttribute('min', '0');
    expect(input).toHaveAttribute('max', '60');
  });

  test('yes and no are booleans', async () => {
    const user = userEvent.setup();
    show(<Filled definitions={form} />);

    await user.click(screen.getByRole('radio', { name: 'No' }));
    expect(held()).toEqual({ registered: false });

    await user.click(screen.getByRole('radio', { name: 'Yes' }));
    expect(held()).toEqual({ registered: true });
  });

  test('a switch, where the designer asks for one', async () => {
    const user = userEvent.setup();
    const asSwitch = withAttributes(named(form, 'registered'), { 'ui:component': 'toggle' });
    show(<Filled definitions={[asSwitch]} />);

    await user.click(screen.getByRole('switch', { name: /Registered dealer/ }));

    expect(held()).toEqual({ registered: true });
  });

  test('one of the options of a rule, from a dropdown', async () => {
    const user = userEvent.setup();
    show(<Filled definitions={[named(form, 'category')]} />);

    await user.click(screen.getByRole('combobox', { name: /Dealer category/ }));
    await user.click(await screen.findByRole('option', { name: 'Wholesale' }));

    expect(held()).toEqual({ category: 'WHOLESALE' });
  });

  test('a required choice cannot be cleared, another can', async () => {
    const user = userEvent.setup();
    const optional = { ...named(form, 'category'), required: false, validators: [] };
    const required = named(form, 'category');
    const { unmount } = show(
      <Filled
        definitions={[withAttributes(optional, { 'style:options': 'Retail:RETAIL' })]}
        initial={{ category: 'RETAIL' }}
      />,
    );
    await user.click(screen.getByRole('combobox', { name: /Dealer category/ }));
    await user.click(await screen.findByRole('option', { name: 'Clear selection' }));
    expect(held()).toEqual({ category: undefined });
    unmount();

    show(<Filled definitions={[required]} initial={{ category: 'RETAIL' }} />);
    await user.click(screen.getByRole('combobox', { name: /Dealer category/ }));
    await screen.findByRole('option', { name: 'Export' });
    expect(screen.queryByRole('option', { name: 'Clear selection' })).toBeNull();
  });

  test('an option of a number is kept as a number', async () => {
    const user = userEvent.setup();
    const asPills = withAttributes(named(catalogue, 'storage'), { 'ui:component': 'option-pills' });
    show(<Filled definitions={[asPills]} />);

    await user.click(screen.getByRole('button', { name: '128 GB' }));
    expect(held()).toEqual({ storage: 128 });
    expect(screen.getByRole('button', { name: '128 GB' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: '128 GB' }));
    expect(held()).toEqual({ storage: undefined });
  });

  test("several of the designer's own options are joined into one text", async () => {
    const user = userEvent.setup();
    const several = withAttributes(named(form, 'occupation'), {
      'style:options': 'Trader:T,Dealer:D,Agent:A',
      'ui:component': 'checkbox-group',
    });
    show(<Filled definitions={[several]} />);

    await user.click(screen.getByRole('checkbox', { name: 'Agent' }));
    await user.click(screen.getByRole('checkbox', { name: 'Trader' }));
    expect(held()).toEqual({ occupation: 'T,A' });

    await user.click(screen.getByRole('checkbox', { name: 'Agent' }));
    await user.click(screen.getByRole('checkbox', { name: 'Trader' }));
    expect(held()).toEqual({ occupation: undefined });
  });

  test('a month of a year, and a length of time in the text the backend reads', async () => {
    const user = userEvent.setup();
    show(<Filled definitions={[named(catalogue, 'bought'), named(catalogue, 'warranty')]} />);

    fireEvent.change(screen.getByLabelText(/Bought in/), { target: { value: '2025-11' } });
    await user.type(screen.getByRole('spinbutton', { name: 'Warranty left, years' }), '1');
    await user.type(screen.getByRole('spinbutton', { name: 'Warranty left, months' }), '6');

    expect(held()).toEqual({ bought: '2025-11', warranty: 'P1Y6M' });

    await user.clear(screen.getByRole('spinbutton', { name: 'Warranty left, years' }));
    expect(held().warranty).toBe('P6M');
    await user.clear(screen.getByRole('spinbutton', { name: 'Warranty left, months' }));
    expect(held().warranty).toBeUndefined();
  });

  test('hours, minutes and seconds', async () => {
    const user = userEvent.setup();
    const duration: PropertyDefinition = {
      name: 'talk',
      label: 'Talk time',
      dataType: { DURATION: 'Duration' } as unknown as PropertyDefinition['dataType'],
      required: false,
    };
    show(<Filled definitions={[duration]} />);

    await user.type(screen.getByRole('spinbutton', { name: 'Talk time, hours' }), '2');
    await user.type(screen.getByRole('spinbutton', { name: 'Talk time, minutes' }), '30');

    expect(held()).toEqual({ talk: 'PT2H30M' });
  });

  test('coordinates are passed through as the map gives them', async () => {
    const user = userEvent.setup();
    show(<Filled definitions={[named(form, 'warehouse')]} />);

    await user.click(screen.getByRole('button', { name: 'Pick on the map' }));

    expect(held()).toEqual({ warehouse: { latitude: 18.93, longitude: 72.83 } });
  });

  test('a group is a map of its own, a group inside it again', async () => {
    const user = userEvent.setup();
    show(<Filled definitions={[named(form, 'company')]} />);
    const company = within(sectionOf('Company'));

    await user.type(company.getByRole('textbox', { name: /Company name/ }), 'Acme');
    await user.type(company.getByRole('spinbutton', { name: /Employees/ }), '40');
    await user.type(company.getByRole('textbox', { name: /Phone/ }), '9876543210');

    expect(held()).toEqual({
      company: { name: 'Acme', size: 40, contact: { phone: '9876543210' } },
    });
  });

  test('two properties of the same name in two groups stay apart', async () => {
    const user = userEvent.setup();
    show(<Filled definitions={[named(form, 'company')]} />);

    await user.type(
      within(sectionOf('Contact person')).getByRole('textbox', { name: /^Name/ }),
      'Asha',
    );

    expect(held()).toEqual({ company: { contact: { name: 'Asha' } } });
  });
});

describe('a list', () => {
  const brands = named(form, 'brands');
  const references = named(form, 'references');

  test('of single values: entries are added, filled, moved and removed', async () => {
    const user = userEvent.setup();
    show(<Filled definitions={[brands]} />);
    expect(screen.getByText('Nothing added yet.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add item/ }));
    expect(held()).toEqual({ brands: [''] });
    await user.type(screen.getByRole('textbox', { name: 'Brands dealt in 1' }), 'Apple');
    await user.click(screen.getByRole('button', { name: /Add item/ }));
    await user.type(screen.getByRole('textbox', { name: 'Brands dealt in 2' }), 'Nokia');
    expect(held()).toEqual({ brands: ['Apple', 'Nokia'] });

    await user.click(screen.getByRole('button', { name: 'Move Brands dealt in 2 up' }));
    expect(held()).toEqual({ brands: ['Nokia', 'Apple'] });
    await user.click(screen.getByRole('button', { name: 'Move Brands dealt in 1 down' }));
    expect(held()).toEqual({ brands: ['Apple', 'Nokia'] });

    await user.click(screen.getByRole('button', { name: 'Remove Brands dealt in 1' }));
    expect(held()).toEqual({ brands: ['Nokia'] });
  });

  test('an emptied entry stays an entry, so that the others keep their place', async () => {
    const user = userEvent.setup();
    show(<Filled definitions={[brands]} initial={{ brands: ['Apple', 'Nokia'] }} />);

    await user.clear(screen.getByRole('textbox', { name: 'Brands dealt in 1' }));

    expect(held()).toEqual({ brands: ['', 'Nokia'] });
  });

  test('the first cannot move up, the last cannot move down', () => {
    show(<Filled definitions={[brands]} initial={{ brands: ['Apple', 'Nokia'] }} />);

    expect(screen.getByRole('button', { name: 'Move Brands dealt in 1 up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Brands dealt in 1 down' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Move Brands dealt in 2 down' })).toBeDisabled();
  });

  test('its rule says how few and how many: 1 to 5', () => {
    const { unmount } = show(<Filled definitions={[brands]} initial={{ brands: ['Apple'] }} />);
    expect(screen.getByRole('button', { name: 'Remove Brands dealt in 1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Add item/ })).toBeEnabled();
    expect(screen.getByText('1 / 5')).toBeInTheDocument();
    unmount();

    show(<Filled definitions={[brands]} initial={{ brands: ['A', 'B', 'C', 'D', 'E'] }} />);
    expect(screen.getByRole('button', { name: /Add item/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove Brands dealt in 5' })).toBeEnabled();
  });

  test("the designer's own limits and words count before the rule's", () => {
    const limited = withAttributes(brands, {
      'form:max-items': '2',
      'form:add-label': 'Add a brand',
      'form:item-label': 'Brand {n}',
    });
    show(<Filled definitions={[limited]} initial={{ brands: ['Apple', 'Nokia'] }} />);

    expect(screen.getByRole('button', { name: /Add a brand/ })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Brand 2' })).toHaveValue('Nokia');
  });

  test('of groups: an entry is a map of its properties', async () => {
    const user = userEvent.setup();
    show(<Filled definitions={[references]} />);

    await user.click(screen.getByRole('button', { name: /Add item/ }));
    expect(held()).toEqual({ references: [{}] });
    await user.type(screen.getByRole('textbox', { name: /^Name/ }), 'Ravi');
    await user.type(screen.getByRole('spinbutton', { name: /Years known/ }), '4');

    expect(held()).toEqual({ references: [{ name: 'Ravi', years: 4 }] });
  });

  test('an entry of a group is titled as the designer wrote it', () => {
    const titled = withAttributes(references, { 'form:item-label': '{name}, reference {n}' });
    show(<Filled definitions={[titled]} initial={{ references: [{ name: 'Ravi' }, {}] }} />);

    expect(screen.getByText('Ravi, reference 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Ravi, reference 1' })).toBeInTheDocument();
    expect(screen.getByText(', reference 2')).toBeInTheDocument();
  });
});

describe('what the backend refused is shown where it belongs', () => {
  const refusedValues = {
    price: 'cheap',
    display: { size: 'big' },
    colours: ['Black', null],
    accessories: [{}],
  };

  test('its sentence under the field, which is marked and described by it', () => {
    show(<Filled definitions={catalogue} initial={refusedValues} errors={refusedErrors()} />);

    const brand = screen.getByRole('textbox', { name: /Brand/ });
    expect(brand).toHaveAttribute('aria-invalid', 'true');
    expect(brand).toHaveAccessibleDescription('Enter the brand');
    expect(screen.getByRole('spinbutton', { name: /Price when new/ })).toHaveAccessibleDescription(
      /must be a Exact Decimal Number/,
    );
  });

  test('a field that was not refused is not marked', () => {
    show(<Filled definitions={catalogue} initial={refusedValues} errors={refusedErrors()} />);

    expect(screen.getByLabelText(/Bought in/)).not.toHaveAttribute('aria-invalid');
  });

  test('inside a group, at an entry of a list and inside an entry of a list of groups', () => {
    show(<Filled definitions={catalogue} initial={refusedValues} errors={refusedErrors()} />);

    expect(within(sectionOf('Display')).getByRole('spinbutton')).toHaveAccessibleDescription(
      /'display.size' must be a Decimal Number/,
    );
    expect(screen.getByRole('textbox', { name: 'Colours 2' })).toHaveAccessibleDescription(
      /'colours\[1\]' must not be null/,
    );
    expect(screen.getByRole('textbox', { name: 'Colours 1' })).not.toHaveAttribute('aria-invalid');
    expect(
      within(sectionOf('Accessories')).getByRole('textbox', { name: /Name/ }),
    ).toHaveAccessibleDescription('Name the accessory');
  });

  test('a sentence about what has no field is shown above the fields', () => {
    show(<Filled definitions={catalogue} initial={refusedValues} errors={refusedErrors()} />);

    expect(
      screen.getByText("Property at path: 'extra' is not defined by its managed type"),
    ).toBeInTheDocument();
  });

  test('a sentence about a list itself is shown in its section', () => {
    const errors = { brands: 'Name 1 to 5 brands' };
    show(<Filled definitions={[named(form, 'brands')]} errors={errors} />);

    expect(
      within(sectionOf('Brands dealt in')).getByText('Name 1 to 5 brands'),
    ).toBeInTheDocument();
  });

  test('the first refused field gets the cursor', async () => {
    const errors = { email: 'Enter an email address', 'company.name': 'Enter the company name' };
    show(<Filled definitions={form} errors={errors} />);

    await waitFor(() => expect(screen.getByRole('textbox', { name: /Work email/ })).toHaveFocus());
  });

  test('a folded section opens when something inside it was refused', () => {
    const folded = withAttributes(named(form, 'company'), { 'form:collapsible': 'collapsed' });
    const { unmount } = show(<Filled definitions={[folded]} />);
    expect(screen.queryByRole('textbox', { name: /Company name/ })).toBeNull();
    unmount();

    show(<Filled definitions={[folded]} errors={{ 'company.name': 'Enter the company name' }} />);
    expect(screen.getByRole('textbox', { name: /Company name/ })).toHaveAccessibleDescription(
      'Enter the company name',
    );
  });

  test('a folded section is opened and folded with its heading', async () => {
    const user = userEvent.setup();
    const folded = withAttributes(named(form, 'company'), { 'form:collapsible': 'collapsed' });
    show(<Filled definitions={[folded]} />);
    const heading = screen.getByRole('button', { name: 'Company' });
    expect(heading).toHaveAttribute('aria-expanded', 'false');

    await user.click(heading);

    expect(heading).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('textbox', { name: /Company name/ })).toBeInTheDocument();
  });
});

describe('an answer that comes late keeps what was typed meanwhile', () => {
  /** An answer the test gives when it chooses to. */
  function pending<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((res) => {
      resolve = res;
    });
    return { promise, resolve };
  }

  test('an upload that ends after another field was filled', async () => {
    const user = userEvent.setup();
    const upload = pending<{ id: string; etag: null }>();
    sendUpload.mockReturnValue(upload.promise);
    readFile.mockResolvedValue({ ...storedFile, id: 'file-1' });
    show(<Filled definitions={catalogue} withFiles />);

    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    fireEvent.change(input, {
      target: { files: [new File(['%PDF'], 'invoice.pdf', { type: 'application/pdf' })] },
    });
    await user.type(screen.getByRole('textbox', { name: /Brand/ }), 'Apple');
    await user.click(within(sectionOf('Colours')).getByRole('button', { name: /Add item/ }));
    upload.resolve({ id: 'file-1', etag: null });

    await waitFor(() => expect(held().invoice).toBe('file-1'));
    expect(held()).toEqual({ brand: 'Apple', colours: [''], invoice: 'file-1' });
  });

  test('an upload inside a list entry that was moved meanwhile lands in that entry', async () => {
    const user = userEvent.setup();
    const upload = pending<{ id: string; etag: null }>();
    sendUpload.mockReturnValue(upload.promise);
    readFile.mockResolvedValue({ ...storedFile, id: 'file-1' });
    const papers: PropertyDefinition = {
      ...named(catalogue, 'accessories'),
      name: 'papers',
      label: 'Papers',
      items: {
        dataType: named(catalogue, 'accessories').items!.dataType,
        properties: [named(catalogue, 'brand'), named(catalogue, 'invoice')],
      },
    };
    const two = { papers: [{ brand: 'first' }, { brand: 'second' }] };
    show(<Filled definitions={[papers]} initial={two} withFiles />);

    const inputOfFirst = document.querySelectorAll<HTMLInputElement>('input[type="file"]')[0]!;
    fireEvent.change(inputOfFirst, {
      target: { files: [new File(['%PDF'], 'invoice.pdf', { type: 'application/pdf' })] },
    });
    await user.click(screen.getByRole('button', { name: 'Move Papers 1 down' }));
    upload.resolve({ id: 'file-1', etag: null });

    await waitFor(() =>
      expect(held()).toEqual({
        papers: [{ brand: 'second' }, { brand: 'first', invoice: 'file-1' }],
      }),
    );
  });

  test('an upload inside a list entry that was removed meanwhile is written nowhere', async () => {
    const user = userEvent.setup();
    const upload = pending<{ id: string; etag: null }>();
    sendUpload.mockReturnValue(upload.promise);
    const papers: PropertyDefinition = {
      ...named(catalogue, 'accessories'),
      name: 'papers',
      label: 'Papers',
      items: {
        dataType: named(catalogue, 'accessories').items!.dataType,
        properties: [named(catalogue, 'invoice')],
      },
    };
    show(<Filled definitions={[papers]} initial={{ papers: [{}] }} withFiles />);

    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    fireEvent.change(input, {
      target: { files: [new File(['%PDF'], 'invoice.pdf', { type: 'application/pdf' })] },
    });
    await user.click(screen.getByRole('button', { name: 'Remove Papers 1' }));
    upload.resolve({ id: 'file-1', etag: null });
    // Long enough for the answer to reach the form, had it still a field to reach.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(sendUpload).toHaveBeenCalled();
    expect(held()).toEqual({ papers: [] });
  });
});

describe('a file', () => {
  const invoice = named(catalogue, 'invoice');
  const pdf = new File(['%PDF'], 'invoice.pdf', { type: 'application/pdf' });

  function chooseFile(file: File) {
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    fireEvent.change(input, { target: { files: [file] } });
  }

  test('cannot be chosen while the record has no place for files', () => {
    show(<Filled definitions={[invoice]} />);

    expect(screen.getByText('A file can be added once this is saved.')).toBeInTheDocument();
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });

  test('the value is the id the backend gives the uploaded file', async () => {
    sendUpload.mockResolvedValue({ id: 'file-1', etag: null });
    readFile.mockResolvedValue({ ...storedFile, id: 'file-1' });
    show(<Filled definitions={[invoice]} withFiles />);

    chooseFile(pdf);

    await waitFor(() => expect(held()).toEqual({ invoice: 'file-1' }));
    expect(sendUpload).toHaveBeenCalledWith(expect.anything(), place, pdf, expect.anything());
    expect(await screen.findByText(storedFile.fileName as string)).toBeInTheDocument();
  });

  test('a saved file is shown by its name; uploading another replaces it', async () => {
    sendUpload.mockResolvedValue({ id: 'file-2', etag: null });
    readFile.mockImplementation(async (_api, _place, id) => ({ ...storedFile, id }));
    show(<Filled definitions={[invoice]} initial={{ invoice: storedFile.id }} withFiles />);

    expect(await screen.findByText(storedFile.fileName as string)).toBeInTheDocument();
    expect(readFile).toHaveBeenCalledWith(expect.anything(), place, storedFile.id);
    expect(screen.getByText('Uploading another file replaces this one.')).toBeInTheDocument();

    chooseFile(pdf);

    await waitFor(() => expect(held()).toEqual({ invoice: 'file-2' }));
  });

  test('taking the file away takes its id out of the value; the backend deletes nothing', async () => {
    const user = userEvent.setup();
    readFile.mockResolvedValue(storedFile);
    show(<Filled definitions={[invoice]} initial={{ invoice: storedFile.id }} withFiles />);
    await screen.findByText(storedFile.fileName as string);

    await user.click(screen.getByRole('button', { name: 'Remove the file of Invoice' }));

    expect(held()).toEqual({ invoice: undefined });
    expect(sendDelete).not.toHaveBeenCalled();
    expect(screen.queryByText(storedFile.fileName as string)).toBeNull();
  });

  test('a required file can be replaced, not taken away', async () => {
    readFile.mockResolvedValue(storedFile);
    const licence = named(form, 'licence');
    show(<Filled definitions={[licence]} initial={{ licence: storedFile.id }} withFiles />);

    await screen.findByText(storedFile.fileName as string);

    expect(screen.queryByRole('button', { name: /Remove the file/ })).toBeNull();
    expect(document.querySelector('input[type="file"]')).not.toBeNull();
  });

  test('a locked form shows the file and takes none', async () => {
    readFile.mockResolvedValue(storedFile);
    show(
      <Filled definitions={[invoice]} initial={{ invoice: storedFile.id }} withFiles disabled />,
    );

    expect(await screen.findByText(storedFile.fileName as string)).toBeInTheDocument();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(screen.queryByRole('button', { name: /Remove the file/ })).toBeNull();
  });

  test('a file the backend no longer has is said to need uploading again', async () => {
    const answer = recordedAnswer('203-file-not-found.json');
    readFile.mockRejectedValue(problemOfAnswer(answer.status, answer.body));
    show(<Filled definitions={[invoice]} initial={{ invoice: 'gone' }} withFiles />);

    expect(
      await screen.findByText('This file can no longer be used. Upload it again.'),
    ).toBeInTheDocument();
  });
});

describe('the lookup of a PIN code inside a form', () => {
  test('fills city and state and keeps what was typed into other fields while it ran', async () => {
    const user = userEvent.setup();
    let answer!: (city: City) => void;
    readCity.mockReturnValue(new Promise<City>((resolve) => (answer = resolve)));
    readAreas.mockResolvedValue([]);
    show(<Filled definitions={catalogue} />);

    await user.type(screen.getByRole('textbox', { name: /PIN code/ }), '400001');
    await user.type(screen.getByRole('textbox', { name: /Brand/ }), 'Apple');
    answer(recordedAnswer('220-city-of-pin-code.json').body as City);

    await waitFor(() => expect(asMap(held().pickup).city).toBe('Mumbai'));
    expect(held().brand).toBe('Apple');
    expect(held().pickup).toMatchObject({ pinCode: '400001', state: 'Maharashtra' });
  });
});
