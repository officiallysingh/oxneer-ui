import type { FieldViolation } from '@oxneer/api';
import { renderHook } from '@testing-library/react';
import { useForm } from 'react-hook-form';

import { showOnFields } from '../show-on-fields';

function userForm() {
  return renderHook(() => useForm({ defaultValues: { firstName: 'Asha', mobileNo: '12' } })).result
    .current;
}

describe('showOnFields', () => {
  test('puts a violation at the field it names', () => {
    const form = userForm();
    const violations: FieldViolation[] = [{ field: 'mobileNo', message: 'must be ten digits' }];

    const left = showOnFields(form, violations);

    expect(left).toEqual([]);
    expect(form.getFieldState('mobileNo').error).toMatchObject({
      type: 'server',
      message: 'must be ten digits',
    });
  });

  test('gives back what has no field in this form', () => {
    const form = userForm();
    const withoutField: FieldViolation = { field: null, message: 'Pick a role or a permission' };
    const notInTheForm: FieldViolation = { field: 'emailId', message: 'must be an email' };

    const left = showOnFields(form, [withoutField, notInTheForm]);

    expect(left).toEqual([withoutField, notInTheForm]);
    expect(form.formState.errors).toEqual({});
  });
});
