'use client';

import { Button } from '@oxneer/ui';
import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import type { FieldValues } from 'react-hook-form';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';

type PasswordFieldProps<Values extends FieldValues> = Omit<
  ComponentProps<typeof ControlledFormField<Values>>,
  'type' | 'suffix' | 'marksChange'
>;

/** A password of a form, with the button that shows what was typed. */
export function PasswordField<Values extends FieldValues>(props: PasswordFieldProps<Values>) {
  const [isShown, setIsShown] = useState(false);

  return (
    <ControlledFormField
      {...props}
      type={isShown ? 'text' : 'password'}
      marksChange={false}
      suffix={
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={() => setIsShown((shown) => !shown)}
          aria-label={isShown ? 'Hide password' : 'Show password'}
          aria-pressed={isShown}
        >
          {isShown ? (
            <EyeOff className="h-4 w-4" aria-hidden />
          ) : (
            <Eye className="h-4 w-4" aria-hidden />
          )}
        </Button>
      }
    />
  );
}
