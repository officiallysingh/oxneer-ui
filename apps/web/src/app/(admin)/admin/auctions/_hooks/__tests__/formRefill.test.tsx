import { act, renderHook } from '@testing-library/react';
import { useForm } from 'react-hook-form';

import { refillKeepingTyped } from '../formRefill';

interface Values {
  startTime: string;
  reminderLeads: string[];
  softCloseMinutes: string;
}

const SAVED: Values = { startTime: '10:00', reminderLeads: ['24'], softCloseMinutes: '2' };

const formOf = () => renderHook(() => useForm<Values>({ defaultValues: SAVED })).result;

describe('a form filled again from a newer read while the person has typed in it', () => {
  test('keeps what was typed and takes the rest from the read', () => {
    const form = formOf();
    act(() => form.current.setValue('softCloseMinutes', '5', { shouldDirty: true }));

    act(() =>
      refillKeepingTyped(form.current, {
        startTime: '11:30',
        reminderLeads: ['24', '1'],
        softCloseMinutes: '3',
      }),
    );

    expect(form.current.getValues()).toEqual({
      startTime: '11:30',
      reminderLeads: ['24', '1'],
      softCloseMinutes: '5',
    });
  });

  test('what was read is what counts as saved from then on', () => {
    const form = formOf();
    act(() => form.current.setValue('softCloseMinutes', '5', { shouldDirty: true }));
    act(() => refillKeepingTyped(form.current, { ...SAVED, startTime: '11:30' }));

    // A second read: the typed value is still the person's, the start follows again.
    act(() => refillKeepingTyped(form.current, { ...SAVED, startTime: '12:00' }));

    expect(form.current.getValues('softCloseMinutes')).toBe('5');
    expect(form.current.getValues('startTime')).toBe('12:00');
  });

  test('nothing typed: the form is the read', () => {
    const form = formOf();
    const read: Values = { startTime: '11:30', reminderLeads: [], softCloseMinutes: '3' };

    act(() => refillKeepingTyped(form.current, read));

    expect(form.current.getValues()).toEqual(read);
  });
});
