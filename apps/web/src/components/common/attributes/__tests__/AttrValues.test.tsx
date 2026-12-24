/**
 * A record's values, read-only, on definitions and a saved record the backend answered. The one
 * call (a file by its id) is mocked here; the page is read against the backend itself in the
 * browser check.
 */
import { useState, type ReactElement } from 'react';
import {
  fileContentAddress,
  getFile,
  problemOfAnswer,
  propertyFilesOfListing,
  type DefinitionRevision,
  type PropertyDefinition,
  type StoredFile,
} from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { TooltipProvider } from '@oxneer/ui';
import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { PropertyValues } from '@/lib/attributes/form-values';
import { createQueryClient } from '@/lib/query-client';

import { AttrForm } from '../AttrForm';
import { AttrValues, AttrValuesSkeleton } from '../AttrValues';
import { useAttrValues } from '../AttrValuesContext';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  getFile: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ API_URL: 'http://backend.test', api: {} }));

const readFile = jest.mocked(getFile);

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

/** What a dealer could have answered in the recorded form. */
const dealer: PropertyValues = {
  occupation: 'Trader',
  email: 'dealer@example.com',
  experience: 12,
  turnover: '2500000.00',
  registered: false,
  category: 'WHOLESALE',
  since: '2019-04-01',
  office: { addressLine1: '12 Market Street', city: 'Mumbai', pinCode: '400001' },
  warehouse: { latitude: 18.93, longitude: 72.83 },
  company: { name: 'Acme Traders', size: 40, contact: { name: 'Asha', phone: '9876543210' } },
  brands: ['Apple', 'Samsung'],
  references: [{ name: 'Ravi', years: 5 }, { name: 'Meera' }],
};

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

/** One property with its value, as the only thing on the page. */
function showOne(property: PropertyDefinition, value: unknown) {
  return show(<AttrValues definitions={[property]} values={{ [property.name]: value }} />);
}

const fieldAt = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="attr-value-field"][data-path="${name}"]`)!;

const sectionAt = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="attr-value-section"][data-path="${name}"]`)!;

beforeEach(() => {
  jest.clearAllMocks();
  readFile.mockResolvedValue(storedFile);
});

describe('a saved record', () => {
  test('every property of the recorded catalogue shows its recorded value', async () => {
    show(
      <AttrValues
        definitions={catalogue}
        values={savedValues}
        filePlace={place}
        title="Mobile phones"
      />,
    );

    expect(screen.getByRole('heading', { name: 'Mobile phones' })).toBeInTheDocument();
    expect(within(fieldAt('brand')).getByRole('term')).toHaveTextContent('Brand');
    expect(within(fieldAt('brand')).getByRole('definition')).toHaveTextContent('Apple');
    // The stored value is the number 128; the rule's option gives it its label.
    expect(within(fieldAt('storage')).getByRole('definition')).toHaveTextContent('128 GB');
    expect(within(fieldAt('price')).getByRole('definition')).toHaveTextContent('79900.5');
    expect(within(fieldAt('boxed')).getByRole('definition')).toHaveTextContent('Yes');
    expect(within(fieldAt('bought')).getByRole('definition')).toHaveTextContent('Nov 2025');
    expect(within(fieldAt('warranty')).getByRole('definition')).toHaveTextContent(
      '1 year 6 months',
    );
    expect(within(fieldAt('pickup')).getByRole('definition')).toHaveTextContent(
      'Shop 4, Main Road, Main Bazar, City, State, India, 400001',
    );

    const colours = within(fieldAt('colours'));
    expect(colours.getByText('Black')).toBeInTheDocument();
    expect(colours.getByText('Silver')).toBeInTheDocument();

    const accessories = within(fieldAt('accessories'));
    expect(accessories.getByText('Charger')).toBeInTheDocument();
    expect(accessories.getByText('Case')).toBeInTheDocument();
    // The charger is an original; the case says nothing about it.
    expect(accessories.getAllByText('Yes')).toHaveLength(1);
    expect(accessories.getAllByText('—')).toHaveLength(1);

    const display = within(sectionAt('display'));
    expect(display.getByRole('heading', { name: 'Display' })).toBeInTheDocument();
    expect(display.getByText('· 2 fields')).toBeInTheDocument();
    expect(display.getByText('6.1')).toBeInTheDocument();
    expect(display.getByText('OLED')).toBeInTheDocument();

    expect(await within(fieldAt('invoice')).findByText('invoice.png')).toBeInTheDocument();
  });

  test('the single values and the lists come first in the order of the definition, then the groups', () => {
    show(<AttrValues definitions={form} values={dealer} />);

    const terms = [...document.querySelectorAll('[data-slot="attr-value-field"] > dt')];
    expect(terms.map((term) => term.textContent)).toEqual([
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
      'Brands dealt in',
      'Trade references',
    ]);
    expect(sectionAt('company')).toBeInTheDocument();
    expect(fieldAt('company')).toBeNull();
  });

  test('a dealer’s answers read as the form means them', () => {
    show(<AttrValues definitions={form} values={dealer} />);

    expect(fieldAt('category')).toHaveTextContent('Wholesale');
    expect(fieldAt('since')).toHaveTextContent('1 Apr 2019');
    expect(fieldAt('registered')).toHaveTextContent('No');
    expect(fieldAt('experience')).toHaveTextContent('12');
    expect(fieldAt('turnover')).toHaveTextContent('2500000.00');
    expect(fieldAt('office')).toHaveTextContent('12 Market Street, Mumbai, 400001');
    expect(fieldAt('warehouse')).toHaveTextContent('18.93, 72.83');
    // A group inside a group is shown inside it, with its own values.
    const company = within(sectionAt('company'));
    expect(company.getByText('Acme Traders')).toBeInTheDocument();
    expect(company.getByText('Contact person')).toBeInTheDocument();
    expect(company.getByText('Asha')).toBeInTheDocument();
    expect(company.getByText('9876543210')).toBeInTheDocument();
  });

  test('the page shows what the form holds, as it is typed', async () => {
    const user = userEvent.setup();
    function FormAndPage() {
      const [values, setValues] = useState(savedValues);
      return (
        <>
          <AttrForm definitions={catalogue} values={values} onChange={setValues} />
          <AttrValues definitions={catalogue} values={values} />
        </>
      );
    }
    show(<FormAndPage />);

    const brand = screen.getByRole('textbox', { name: /Brand/ });
    await user.clear(brand);
    await user.type(brand, 'Samsung');
    await user.type(screen.getByRole('textbox', { name: 'Colours 2' }), ' grey');
    await user.click(
      within(
        document.querySelector<HTMLElement>('[data-slot="attr-field"][data-path="boxed"]')!,
      ).getByRole('radio', { name: 'No' }),
    );
    await user.clear(screen.getByRole('textbox', { name: /Type/ }));
    await user.type(screen.getByRole('textbox', { name: /Type/ }), 'LCD');

    expect(fieldAt('brand')).toHaveTextContent('Samsung');
    expect(fieldAt('colours')).toHaveTextContent('Silver grey');
    expect(fieldAt('boxed')).toHaveTextContent('No');
    expect(within(sectionAt('display')).getByText('LCD')).toBeInTheDocument();
  });

  test('nothing is shown for a definition without properties', () => {
    const { container } = show(<AttrValues definitions={[]} values={{}} title="Empty" />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('a value that is not there', () => {
  test('each property of a record without values shows a dash, a group says it has no field', () => {
    show(<AttrValues definitions={catalogue} values={{}} filePlace={place} />);

    for (const name of ['brand', 'storage', 'boxed', 'invoice', 'pickup', 'colours']) {
      expect(within(fieldAt(name)).getByRole('definition')).toHaveTextContent('—');
    }
    expect(within(sectionAt('display')).getByText('· 0 fields')).toBeInTheDocument();
    expect(readFile).not.toHaveBeenCalled();
  });

  test('a no and a zero are values', () => {
    show(<AttrValues definitions={form} values={{ registered: false, experience: 0 }} />);
    expect(fieldAt('registered')).toHaveTextContent('No');
    expect(fieldAt('experience')).toHaveTextContent('0');
  });

  test('the designer’s words stand in for the dash', () => {
    showOne(withAttributes(named(form, 'occupation'), { 'list:empty': 'Not stated' }), '  ');
    expect(fieldAt('occupation')).toHaveTextContent('Not stated');
  });

  test('a group counts its one field as "1 field"', () => {
    show(<AttrValues definitions={catalogue} values={{ display: { type: 'OLED' } }} />);
    expect(within(sectionAt('display')).getByText('· 1 field')).toBeInTheDocument();
  });
});

describe('what the designer hides', () => {
  test('a hidden property is left out, in a group too', () => {
    const company = named(form, 'company');
    const withHidden = [
      withAttributes(named(form, 'occupation'), { 'list:hidden': 'true' }),
      named(form, 'email'),
      {
        ...company,
        properties: company.properties!.map((property) =>
          property.name === 'size' ? withAttributes(property, { 'list:hidden': 'true' }) : property,
        ),
      },
    ];
    show(<AttrValues definitions={withHidden} values={dealer} />);

    expect(fieldAt('occupation')).toBeNull();
    expect(screen.queryByText('Trader')).toBeNull();
    expect(fieldAt('email')).toBeInTheDocument();
    expect(within(sectionAt('company')).queryByText('Employees')).toBeNull();
    // The hidden one is not counted either: the name and the contact person are left.
    expect(within(sectionAt('company')).getByText('· 2 fields')).toBeInTheDocument();
  });

  test('a hidden label is still there for a screen reader', () => {
    showOne(withAttributes(named(form, 'occupation'), { 'list:hide-label': 'true' }), 'Trader');
    const term = within(fieldAt('occupation')).getByRole('term');
    expect(term).toHaveTextContent('Occupation');
    expect(term).toHaveClass('sr-only');
  });

  test('a shown label is not', () => {
    showOne(named(form, 'occupation'), 'Trader');
    expect(within(fieldAt('occupation')).getByRole('term')).not.toHaveClass('sr-only');
  });

  test('a group with the layout "hidden" has no section', () => {
    const hidden = withAttributes(named(form, 'company'), { 'list:composite.layout': 'hidden' });
    show(<AttrValues definitions={[hidden, named(form, 'email')]} values={dealer} />);
    expect(sectionAt('company')).toBeNull();
    expect(screen.queryByText('Acme Traders')).toBeNull();
  });
});

describe('the width of a value', () => {
  const takesTheRow = (name: string) => fieldAt(name).classList.contains('sm:col-span-2');

  test('a file, an address and a list of groups take the whole row; a text does not', () => {
    show(<AttrValues definitions={catalogue} values={savedValues} filePlace={place} />);

    expect(takesTheRow('invoice')).toBe(true);
    expect(takesTheRow('pickup')).toBe(true);
    expect(takesTheRow('accessories')).toBe(true);
    expect(takesTheRow('brand')).toBe(false);
    expect(takesTheRow('colours')).toBe(false);
  });

  test('list:span decides where it is given', () => {
    const narrowAddress = withAttributes(named(catalogue, 'pickup'), { 'list:span': 'auto' });
    const wideBrand = withAttributes(named(catalogue, 'brand'), { 'list:span': 'full' });
    show(<AttrValues definitions={[narrowAddress, wideBrand]} values={savedValues} />);

    expect(takesTheRow('pickup')).toBe(false);
    expect(takesTheRow('brand')).toBe(true);
  });

  test.each([
    [{ 'ui:multiline': 'true' }],
    [{ 'ui:component': 'textarea' }],
    [{ 'list:display': 'multiline' }],
    [{ 'list:display': 'image-grid' }],
  ])('a long text takes the row: %j', (attributes) => {
    showOne(withAttributes(named(form, 'occupation'), attributes), 'Trader');
    expect(takesTheRow('occupation')).toBe(true);
  });
});

describe('a file', () => {
  test('is read once from the place of the record’s property files and offered for download', async () => {
    show(<AttrValues definitions={catalogue} values={savedValues} filePlace={place} />);

    const invoice = within(fieldAt('invoice'));
    const download = await invoice.findByRole('link', { name: 'Download invoice.png' });
    expect(download).toHaveAttribute(
      'href',
      `http://backend.test${fileContentAddress(place, storedFile.id as string)}`,
    );
    expect(readFile).toHaveBeenCalledTimes(1);
    expect(readFile.mock.calls[0]!.slice(1)).toEqual([place, savedValues['invoice']]);
    // Read-only: nothing to take the file away with.
    expect(invoice.queryByRole('button')).toBeNull();
  });

  test('that is no longer there says so', async () => {
    const answer = recordedAnswer('203-file-not-found.json');
    readFile.mockRejectedValue(problemOfAnswer(answer.status, answer.body));
    show(<AttrValues definitions={catalogue} values={savedValues} filePlace={place} />);

    expect(await within(fieldAt('invoice')).findByRole('alert')).toHaveTextContent(
      'This file is no longer there.',
    );
  });

  test('that cannot be read says how to try again', async () => {
    readFile.mockRejectedValue(new Error('The network is down'));
    show(<AttrValues definitions={catalogue} values={savedValues} filePlace={place} />);

    expect(await within(fieldAt('invoice')).findByRole('alert')).toHaveTextContent(
      'The file could not be read. Reload the page to try again.',
    );
  });

  test('is not asked for on a screen without a place for files', () => {
    show(<AttrValues definitions={catalogue} values={savedValues} />);

    expect(fieldAt('invoice')).toHaveTextContent('The file cannot be shown here.');
    expect(readFile).not.toHaveBeenCalled();
  });
});

describe('the look of a single value', () => {
  const occupation = named(form, 'occupation');
  const category = named(form, 'category');
  const experience = named(form, 'experience');
  const registered = named(form, 'registered');
  const since = named(form, 'since');

  test('a badge with the option’s label, in the tone its value is mapped to', () => {
    const look = {
      'list:display': 'badge',
      'list:badge.color-map': 'WHOLESALE:success,RETAIL:warning',
    };
    showOne(withAttributes(category, look), 'WHOLESALE');

    const badge = screen.getByText('Wholesale');
    expect(badge).toHaveClass('rounded-md', 'text-success');
  });

  test('a badge of a value the map does not name takes the tone asked for, else the primary one', () => {
    const { unmount } = showOne(
      withAttributes(category, { 'list:display': 'pill', 'list:badge.color': 'info' }),
      'EXPORT',
    );
    expect(screen.getByText('Export')).toHaveClass('rounded-full', 'text-info');
    unmount();

    showOne(
      withAttributes(category, { 'list:display': 'pill', 'list:badge.color': 'pink' }),
      'EXPORT',
    );
    expect(screen.getByText('Export')).toHaveClass('text-primary');
  });

  test('a solid and an outline badge, with a dot and in a size', () => {
    const { unmount } = showOne(
      withAttributes(category, {
        'list:display': 'badge',
        'list:badge.variant': 'solid',
        'list:badge.size': 'lg',
        'list:badge.dot': 'true',
      }),
      'RETAIL',
    );
    const solid = screen.getByText('Retail');
    expect(solid).toHaveClass('bg-primary', 'text-primary-foreground', 'h-7');
    expect(solid.querySelector('[aria-hidden]')).toHaveClass('bg-current');
    unmount();

    showOne(
      withAttributes(category, { 'list:display': 'badge', 'list:badge.variant': 'outline' }),
      'RETAIL',
    );
    expect(screen.getByText('Retail')).toHaveClass('bg-transparent', 'border-primary/50');
  });

  test('tags: one for each of the values kept in one text, muted unless asked otherwise', () => {
    showOne(withAttributes(occupation, { 'list:display': 'tags' }), 'Trader,Exporter');

    expect(screen.getByText('Trader')).toHaveClass('rounded-full', 'text-muted-foreground');
    expect(screen.getByText('Exporter')).toBeInTheDocument();
  });

  test('every option with the chosen one marked', () => {
    showOne(withAttributes(category, { 'list:display': 'options' }), 'WHOLESALE');

    expect(screen.getByText('Wholesale')).toHaveClass('text-primary');
    expect(screen.getByText('Wholesale')).toHaveTextContent('Selected: Wholesale');
    expect(screen.getByText('Retail')).toHaveClass('text-muted-foreground');
    expect(screen.getByText('Retail')).not.toHaveTextContent('Selected');
  });

  test('a colour among the colours to choose from, or alone', () => {
    const colours = { 'list:display': 'color-swatch', 'style:color-options': 'black,silver' };
    const { unmount } = showOne(withAttributes(occupation, colours), 'silver');
    expect(screen.getByText('silver')).toHaveTextContent('Selected: silver');
    expect(screen.getByText('black').parentElement).toHaveClass('opacity-50');
    expect(screen.getByText('silver').parentElement).toHaveClass('border-primary');
    unmount();

    showOne(withAttributes(occupation, { ...colours, 'list:swatch.show-all': 'false' }), 'silver');
    expect(screen.queryByText('black')).toBeNull();
    expect(screen.getByText('silver')).not.toHaveTextContent('Selected');
  });

  test('a colour to choose from is a swatch without being asked', () => {
    showOne(withAttributes(occupation, { 'style:color-options': 'black,silver' }), 'black');
    expect(screen.getByText('black')).toHaveTextContent('Selected: black');
  });

  test('a price in its currency', () => {
    const look = { 'list:display': 'price', 'list:price.currency': 'INR', 'list:price.size': 'lg' };
    showOne(withAttributes(named(form, 'turnover'), look), '2500000.00');

    const price = within(fieldAt('turnover')).getByText(/₹/);
    expect(price.textContent).toMatch(/₹\s?25,00,000|₹\s?2,500,000/);
    expect(price).toHaveClass('text-xl', 'tabular-nums');
  });

  test('a rating out of the stars asked for', () => {
    showOne(withAttributes(experience, { 'list:display': 'rating', 'list:rating.max': '8' }), 3);

    expect(screen.getByLabelText('3 out of 8')).toBeInTheDocument();
    expect(fieldAt('experience')).toHaveTextContent('3/8');
  });

  test('a rating is out of five unless asked, never out of more than ten, never above its stars', () => {
    const { unmount } = showOne(withAttributes(experience, { 'list:display': 'rating' }), 9);
    expect(screen.getByLabelText('5 out of 5')).toBeInTheDocument();
    unmount();

    showOne(withAttributes(experience, { 'list:display': 'rating', 'list:rating.max': '40' }), 12);
    expect(screen.getByLabelText('10 out of 10')).toBeInTheDocument();
  });

  test('a bar of progress named by the property, with its share', () => {
    showOne(
      withAttributes(experience, { 'list:display': 'progress', 'list:progress.max': '40' }),
      12,
    );

    const bar = screen.getByRole('progressbar', { name: 'Years of experience' });
    expect(bar).toHaveAttribute('aria-valuenow', '12');
    expect(bar).toHaveAttribute('aria-valuemax', '40');
    expect(fieldAt('experience')).toHaveTextContent('30%');
  });

  test('a bar of progress with the amount beside it, or with nothing', () => {
    const look = { 'list:display': 'progress', 'list:progress.label': 'value' };
    const { unmount } = showOne(withAttributes(experience, look), 12);
    expect(fieldAt('experience')).toHaveTextContent('12 / 100');
    unmount();

    showOne(withAttributes(experience, { ...look, 'list:progress.label': 'none' }), 12);
    expect(within(fieldAt('experience')).getByRole('definition')).toHaveTextContent('');
  });

  test('a link opens in a new tab and says so', () => {
    showOne(withAttributes(occupation, { 'list:display': 'link' }), 'example.com/dealer');

    const link = screen.getByRole('link', { name: /example\.com\/dealer/ });
    expect(link).toHaveAttribute('href', 'https://example.com/dealer');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveTextContent('(opens in a new tab)');
  });

  test('a link in the same tab under the designer’s words', () => {
    const look = {
      'list:display': 'link',
      'list:link.new-tab': 'false',
      'list:link.label': 'Open the profile',
    };
    showOne(withAttributes(occupation, look), 'https://example.com/dealer');

    const link = screen.getByRole('link', { name: 'Open the profile' });
    expect(link).not.toHaveAttribute('target');
  });

  test('an address that is not safe to follow stays text', () => {
    showOne(withAttributes(occupation, { 'list:display': 'link' }), 'javascript:alert(1)');

    // No anchor at all: one without an address has no role, and would still be one.
    expect(fieldAt('occupation').querySelector('a')).toBeNull();
    expect(fieldAt('occupation')).toHaveTextContent('javascript:alert(1)');
  });

  test('an email and a phone number can be followed', () => {
    const { unmount } = showOne(
      withAttributes(named(form, 'email'), { 'list:display': 'email' }),
      'dealer@example.com',
    );
    const mail = screen.getByRole('link', { name: 'dealer@example.com' });
    expect(mail).toHaveAttribute('href', 'mailto:dealer@example.com');
    expect(mail).not.toHaveAttribute('target');
    unmount();

    showOne(withAttributes(occupation, { 'list:display': 'phone' }), '+91 98765-43210');
    expect(screen.getByRole('link', { name: '+91 98765-43210' })).toHaveAttribute(
      'href',
      'tel:+919876543210',
    );
  });

  test('a yes or no in the designer’s words, as text or as a badge', () => {
    const words = { 'list:boolean.true': 'Registered', 'list:boolean.false': 'Not registered' };
    const { unmount } = showOne(
      withAttributes(registered, {
        ...words,
        'list:display': 'boolean',
        'list:boolean.style': 'text',
      }),
      true,
    );
    expect(screen.getByText('Registered')).not.toHaveClass('text-success');
    unmount();

    showOne(
      withAttributes(registered, {
        ...words,
        'list:display': 'boolean',
        'list:boolean.style': 'badge',
      }),
      false,
    );
    expect(screen.getByText('Not registered')).toHaveClass('rounded-full', 'text-muted-foreground');
  });

  test('a yes is green with a tick, a no is muted', () => {
    const { unmount } = showOne(registered, true);
    expect(screen.getByText('Yes')).toHaveClass('text-success');
    unmount();

    showOne(registered, false);
    expect(screen.getByText('No')).toHaveClass('text-muted-foreground');
  });

  test('a yes kept as text by an older record is a yes', () => {
    showOne(registered, 'true');
    expect(fieldAt('registered')).toHaveTextContent('Yes');
  });

  test('a picture at an address on the web, named by the property', () => {
    const look = { 'list:display': 'image', 'list:image.size': 'lg', 'list:image.shape': 'circle' };
    showOne(withAttributes(occupation, look), 'https://example.com/shop.png');

    const picture = screen.getByRole('img', { name: 'Occupation' });
    expect(picture).toHaveAttribute('src', 'https://example.com/shop.png');
    expect(picture).toHaveClass('h-24', 'rounded-full', 'object-cover');
  });

  test('several pictures kept in one text; a text that is no address stays text', () => {
    const { unmount } = showOne(
      withAttributes(occupation, { 'list:display': 'image-grid' }),
      'https://example.com/a.png,https://example.com/b.png',
    );
    expect(screen.getAllByRole('img')).toHaveLength(2);
    unmount();

    showOne(withAttributes(occupation, { 'list:display': 'image' }), 'javascript:alert(1)');
    expect(screen.queryByRole('img')).toBeNull();
    expect(fieldAt('occupation')).toHaveTextContent('javascript:alert(1)');
  });

  test('an icon by its name; an unknown name as text', () => {
    const { unmount } = showOne(withAttributes(occupation, { 'list:display': 'icon' }), 'truck');
    expect(fieldAt('occupation').querySelector('svg')).toBeInTheDocument();
    expect(screen.getByText('truck')).toHaveClass('sr-only');
    unmount();

    showOne(withAttributes(occupation, { 'list:display': 'icon' }), 'no-such-icon');
    expect(fieldAt('occupation').querySelector('svg')).toBeNull();
    expect(screen.getByText('no-such-icon')).not.toHaveClass('sr-only');
  });

  test('a text between its prefix and its suffix, in the format asked for', () => {
    const look = { 'list:prefix': '~', 'list:suffix': ' yrs', 'list:format': 'number' };
    showOne(withAttributes(experience, look), 1200);

    expect(within(fieldAt('experience')).getByRole('definition').textContent).toMatch(
      /^~1,200 yrs$/,
    );
  });

  test('a long text is cut, with the whole of it in its title', () => {
    const { unmount } = showOne(
      withAttributes(occupation, { 'list:truncate': '6' }),
      'Trader of phones',
    );
    expect(screen.getByText('Trader…')).toHaveAttribute('title', 'Trader of phones');
    unmount();

    const short = showOne(withAttributes(occupation, { 'list:display': 'truncated' }), 'Trader');
    expect(screen.getByText('Trader')).not.toHaveAttribute('title');
    short.unmount();

    // The look "truncated" cuts at 80 characters where no length is given.
    const long = 'Trader of phones, tablets and accessories '.repeat(3).trim();
    showOne(withAttributes(occupation, { 'list:display': 'truncated' }), long);
    const cut = within(fieldAt('occupation')).getByTitle(long);
    expect(cut.textContent).toBe(`${long.slice(0, 80).trimEnd()}…`);
  });

  test('a value without a prefix or a suffix is not wrapped for them', () => {
    showOne(occupation, 'Trader');
    expect(within(fieldAt('occupation')).getByRole('definition').firstElementChild).toHaveClass(
      'text-sm',
      'text-foreground',
    );
  });

  test('a text of several lines keeps its lines; code is set in a fixed width', () => {
    const { unmount } = showOne(
      withAttributes(occupation, { 'ui:multiline': 'true' }),
      'Trader\nExporter',
    );
    expect(screen.getByText(/Trader/)).toHaveClass('whitespace-pre-wrap');
    unmount();

    showOne(withAttributes(occupation, { 'list:display': 'monospace' }), 'GST-22AAAAA0000A1Z5');
    expect(screen.getByText('GST-22AAAAA0000A1Z5')).toHaveClass('font-mono');
  });

  test('a date reads as a date, and as the format asked for where one is', () => {
    const { unmount } = showOne(since, '2019-04-01');
    expect(fieldAt('since')).toHaveTextContent('1 Apr 2019');
    unmount();

    showOne(withAttributes(since, { 'list:format': 'uppercase' }), '2019-04-01');
    expect(fieldAt('since')).toHaveTextContent('2019-04-01');
  });

  test('a date the backend could not have written is shown as it is', () => {
    showOne(since, 'last spring');
    expect(fieldAt('since')).toHaveTextContent('last spring');
  });

  test('an address or coordinates with a prefix keep it', () => {
    showOne(withAttributes(named(form, 'warehouse'), { 'list:prefix': 'GPS ' }), {
      latitude: 18.93,
      longitude: 72.83,
    });
    expect(fieldAt('warehouse')).toHaveTextContent('GPS 18.93, 72.83');
  });
});

describe('a list', () => {
  const brands = named(form, 'brands');
  const references = named(form, 'references');

  test('single values are chips in a row; groups are cards with their fields', () => {
    show(<AttrValues definitions={[brands, references]} values={dealer} />);

    expect(screen.getByText('Apple').closest('.rounded-full')).toBeInTheDocument();
    const cards = fieldAt('references').querySelectorAll('.rounded-lg.border');
    expect(cards).toHaveLength(2);
    expect(within(cards[0] as HTMLElement).getByText('Ravi')).toBeInTheDocument();
    expect(within(cards[0] as HTMLElement).getByText('5')).toBeInTheDocument();
    expect(within(cards[1] as HTMLElement).getByText('Meera')).toBeInTheDocument();
  });

  test('the empty entries are left out, and a list of only those is empty', () => {
    const { unmount } = showOne(brands, ['Apple', '', '  ', null]);
    expect(fieldAt('brands').querySelectorAll('.rounded-full')).toHaveLength(1);
    unmount();

    showOne(withAttributes(brands, { 'list:empty': 'No brand named' }), ['', null]);
    expect(fieldAt('brands')).toHaveTextContent('No brand named');
  });

  test('a single value kept before the property became a list is its only entry', () => {
    showOne(brands, 'Apple');
    expect(screen.getByText('Apple').closest('.rounded-full')).toBeInTheDocument();
  });

  test('bullets and numbers', () => {
    const { unmount } = showOne(withAttributes(brands, { 'list:list.layout': 'bullets' }), [
      'Apple',
      'Samsung',
    ]);
    expect(screen.getByRole('list').tagName).toBe('UL');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    unmount();

    showOne(withAttributes(references, { 'list:list.layout': 'numbered' }), dealer['references']);
    expect(screen.getByRole('list').tagName).toBe('OL');
    // A group in one line: its filled values one after another.
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Name:Ravi·Years known:5');
    expect(screen.getAllByRole('listitem')[1]).toHaveTextContent(/^Name:Meera$/);
  });

  test('a table of the groups, and cards in its place on a phone', () => {
    showOne(withAttributes(references, { 'list:list.layout': 'table' }), dealer['references']);

    const table = screen.getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Name', 'Years known']);
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(table.parentElement).toHaveClass('hidden', 'sm:block');
    const cards = fieldAt('references').querySelector('.sm\\:hidden')!;
    expect(within(cards as HTMLElement).getByText('Ravi')).toBeInTheDocument();
  });

  test('a table is asked for in vain on a list of single values', () => {
    showOne(withAttributes(brands, { 'list:list.layout': 'table' }), ['Apple']);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText('Apple')).toBeInTheDocument();
  });

  test('compact: each group in one line; separated: lines between the entries', () => {
    const { unmount } = showOne(
      withAttributes(references, { 'list:list.layout': 'compact' }),
      dealer['references'],
    );
    expect(fieldAt('references').querySelector('dl dl')).toBeNull();
    expect(fieldAt('references')).toHaveTextContent('Name:Ravi·Years known:5');
    unmount();

    showOne(
      withAttributes(references, { 'list:list.item-style': 'separated' }),
      dealer['references'],
    );
    expect(fieldAt('references').querySelector('.divide-y')).toBeInTheDocument();
  });

  test('an entry takes the look its item asks for, over the list’s', () => {
    const asBadges = withAttributes(brands, { 'list:display': 'badge' });
    const { unmount } = showOne(asBadges, ['Apple']);
    // The list's look is the entry's where the item says nothing.
    expect(screen.getByText('Apple')).toHaveClass('rounded-md');
    // A badge is not put into the chip of a plain entry.
    expect(screen.getByText('Apple').closest('.bg-muted')).toBeNull();
    unmount();

    const itemAsPill = {
      ...asBadges,
      items: { ...asBadges.items!, attributes: { 'list:display': 'pill' } },
    };
    showOne(itemAsPill, ['Apple']);
    expect(screen.getByText('Apple')).toHaveClass('rounded-full');
  });

  test('a hidden property of the groups is no column', () => {
    const withoutYears = {
      ...references,
      items: {
        ...references.items!,
        properties: references.items!.properties!.map((property) =>
          property.name === 'years'
            ? withAttributes(property, { 'list:hidden': 'true' })
            : property,
        ),
      },
    };
    showOne(withoutYears, dealer['references']);

    expect(fieldAt('references')).toHaveTextContent('Ravi');
    expect(screen.queryByText('Years known')).toBeNull();
  });
});

describe('a group', () => {
  const company = named(form, 'company');
  const values = { company: { name: 'Acme Traders', contact: { name: 'Asha' } } };
  const laidOut = (attributes: Record<string, string>) => {
    show(<AttrValues definitions={[withAttributes(company, attributes)]} values={values} />);
    return sectionAt('company');
  };

  test('is a table of rows: each label beside its value, the empty ones with a dash', () => {
    const section = laidOut({});

    const rows = section.querySelectorAll(':scope > dl > div');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('Company nameAcme Traders');
    expect(rows[1]).toHaveTextContent('Employees—');
    expect(within(section).getByText('· 2 fields')).toBeInTheDocument();
  });

  test('leaves the empty rows out where the designer asks', () => {
    const section = laidOut({ 'list:composite.show-empty': 'false' });

    expect(section.querySelectorAll(':scope > dl > div')).toHaveLength(2);
    expect(within(section).queryByText('Employees')).toBeNull();
  });

  test('in one line: the filled values with their labels, a dot between them', () => {
    const section = laidOut({ 'list:composite.layout': 'inline' });

    expect(section.querySelector(':scope > dl')).toBeNull();
    expect(section.querySelector(':scope > p')).toHaveTextContent(/^Company name:Acme Traders·/);
    expect(within(section).queryByText('Employees:')).toBeNull();
  });

  test('as a grid of the columns asked for, a group inside over the whole width', () => {
    const section = laidOut({ 'list:composite.layout': 'grid', 'list:composite.columns': '3' });

    const grid = section.querySelector(':scope > .grid')!;
    expect(grid).toHaveClass('lg:grid-cols-3', 'gap-3');
    expect(within(grid as HTMLElement).getByText('Contact person').parentElement).toHaveClass(
      'col-span-full',
    );
    expect(within(grid as HTMLElement).getByText('Company name').parentElement).not.toHaveClass(
      'col-span-full',
    );
  });

  test('as cards, with the gap asked for', () => {
    const section = laidOut({ 'list:composite.layout': 'card', 'list:composite.gap': 'loose' });

    const grid = section.querySelector(':scope > .grid')!;
    expect(grid).toHaveClass('gap-5');
    expect(within(grid as HTMLElement).getByText('Company name').parentElement).toHaveClass(
      'rounded-lg',
      'border',
    );
  });

  test('as a list of terms, the labels as wide as asked', () => {
    const section = laidOut({
      'list:composite.layout': 'definition',
      'list:composite.label-width': 'xl',
    });

    expect(section.querySelector(':scope > dl')).toHaveClass('space-y-2');
    expect(within(section).getByText('Company name')).toHaveClass('sm:w-48');
  });

  test('has the icon the designer named in its heading', () => {
    const { unmount } = show(
      <AttrValues
        definitions={[withAttributes(company, { 'list:composite.icon': 'truck' })]}
        values={values}
      />,
    );
    const heading = within(sectionAt('company')).getByRole('heading', { name: 'Company' });
    expect(heading.parentElement!.querySelector('svg')).toBeInTheDocument();
    unmount();

    show(<AttrValues definitions={[company]} values={values} />);
    expect(sectionAt('company').querySelector('svg')).toBeNull();
  });

  test('without any value says so in the designer’s words', () => {
    const emptyOut = withAttributes(company, {
      'list:composite.show-empty': 'false',
      'list:empty': 'No company given',
    });
    show(<AttrValues definitions={[emptyOut]} values={{}} />);

    expect(sectionAt('company')).toHaveTextContent('No company given');
  });
});

describe('the parts around the values', () => {
  test('the skeleton is not read out', () => {
    const { container } = render(<AttrValuesSkeleton fields={4} />);

    const skeleton = container.querySelector('[data-slot="attr-values-skeleton"]')!;
    expect(skeleton).toHaveAttribute('aria-hidden', 'true');
    expect(skeleton.querySelectorAll('.grid > div')).toHaveLength(4);
  });

  test('a value outside of <AttrValues> is a mistake that says so', () => {
    function Lost() {
      useAttrValues();
      return null;
    }
    const silenced = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Lost />)).toThrow('useAttrValues is used outside of <AttrValues>');
    silenced.mockRestore();
  });
});
