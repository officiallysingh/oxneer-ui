import { problemOfAnswer, type FieldViolation } from '@oxneer/api';
import { recordedAnswer } from '@oxneer/api/testing';
import { render, renderHook, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';

import { showOnFields } from '../show-on-fields';

/** The violations of a refusal, as the backend answered it. */
function recordedViolations(file: string): FieldViolation[] {
  const answer = recordedAnswer(file);
  return problemOfAnswer(answer.status, answer.body).violations;
}

function userForm() {
  return renderHook(() =>
    useForm({ defaultValues: { firstName: 'Asha', lastName: 'K2', mobileNo: '12' } }),
  ).result.current;
}

/** The shape of the request that creates an auction, as far as the recorded refusal names it. */
function auctionForm() {
  return renderHook(() =>
    useForm({
      defaultValues: {
        title: 'Hi',
        subCategories: [] as string[],
        unit: { name: 'x', openingPrice: '0' },
        settings: { auctioneers: [] as string[] },
      },
    }),
  ).result.current;
}

describe('showOnFields', () => {
  test('puts each violation of a refused user change at its field', () => {
    const form = userForm();

    const left = showOnFields(form, recordedViolations('178-user-patch-invalid.json'));

    expect(left).toEqual([]);
    expect(form.getFieldState('mobileNo').error).toMatchObject({
      type: 'server',
      message: 'must match "^[6-9]\\d{9}$"',
    });
    expect(form.getFieldState('lastName').error?.message).toMatch(/^must match/);
    expect(form.getFieldState('firstName').error).toBeUndefined();
  });

  test('finds a field inside an object by its path', () => {
    const form = auctionForm();

    const left = showOnFields(form, recordedViolations('022-create-auction-invalid.json'));

    expect(left).toEqual([]);
    expect(form.getFieldState('unit.name').error?.message).toBe('size must be between 3 and 255');
    expect(form.getFieldState('unit.openingPrice').error?.message).toBe(
      'Opening price must be greater than 0',
    );
    expect(form.getFieldState('settings.auctioneers').error?.message).toBe('must not be empty');
    expect(form.getFieldState('title').error?.message).toBe('size must be between 5 and 100');
  });

  test('shows every message of a field that broke two rules', () => {
    const form = auctionForm();

    showOnFields(form, recordedViolations('022-create-auction-invalid.json'));

    expect(form.getFieldState('subCategories').error?.message).toBe(
      'An auction is listed under 1 to 15 sub categories · must not be empty',
    );
  });

  test('says a message once when the backend sends it twice', () => {
    const form = userForm();
    const twice: FieldViolation[] = [
      { field: 'mobileNo', message: 'must be ten digits' },
      { field: 'mobileNo', message: 'must be ten digits' },
    ];

    showOnFields(form, twice);

    expect(form.getFieldState('mobileNo').error?.message).toBe('must be ten digits');
  });

  test('finds a field in a list by its place', () => {
    const form = renderHook(() =>
      useForm({ defaultValues: { units: [{ name: 'Lot 1' }, { name: '' }] } }),
    ).result.current;

    const left = showOnFields(form, [{ field: 'units[1].name', message: 'must not be blank' }]);

    expect(left).toEqual([]);
    expect(form.getFieldState('units.1.name').error?.message).toBe('must not be blank');
    expect(form.getFieldState('units.0.name').error).toBeUndefined();
  });

  test('uses the form’s own name for a property, where the form has one', () => {
    const form = renderHook(() => useForm({ defaultValues: { openingPrice: '0', title: 'Hi' } }))
      .result.current;

    const left = showOnFields(form, recordedViolations('022-create-auction-invalid.json'), {
      fieldOf: { 'unit.openingPrice': 'openingPrice' },
    });

    expect(form.getFieldState('openingPrice').error?.message).toBe(
      'Opening price must be greater than 0',
    );
    expect(form.getFieldState('title').error?.message).toBe('size must be between 5 and 100');
    expect(left.map((violation) => violation.field)).toEqual([
      'subCategories',
      'unit.name',
      'settings.auctioneers',
      'subCategories',
    ]);
  });

  test('gives back what has no field in this form', () => {
    const form = userForm();
    const withoutField: FieldViolation = { field: null, message: 'Pick a role or a permission' };
    const notInTheForm: FieldViolation = { field: 'emailId', message: 'must be an email' };

    const left = showOnFields(form, [withoutField, notInTheForm]);

    expect(left).toEqual([withoutField, notInTheForm]);
    expect(form.formState.errors).toEqual({});
  });

  test('puts the cursor into the first field with a violation', () => {
    function Form({ onReady }: { onReady: (form: ReturnType<typeof userForm>) => void }) {
      const form = useForm({
        defaultValues: { firstName: 'Asha', lastName: 'K2', mobileNo: '12' },
      });
      onReady(form);
      return (
        <form>
          <input aria-label="First name" {...form.register('firstName')} />
          <input aria-label="Last name" {...form.register('lastName')} />
          <input aria-label="Mobile number" {...form.register('mobileNo')} />
        </form>
      );
    }
    let form: ReturnType<typeof userForm> | undefined;
    render(<Form onReady={(ready) => (form = ready)} />);

    showOnFields(form!, recordedViolations('178-user-patch-invalid.json'));

    expect(screen.getByLabelText('Mobile number')).toHaveFocus();
  });
});
