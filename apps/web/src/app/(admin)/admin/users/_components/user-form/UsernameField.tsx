'use client';

import { Check, Loader2 } from 'lucide-react';
import { useWatch, type UseFormReturn } from 'react-hook-form';

import { ControlledFormField } from '@/components/common/admin/ControlledFormField';
import type { NameAvailability } from '@/hooks/admin';
import { USERNAME_RULES } from '@/lib/validation';

import { FIELD_LABELS, fieldId, suggestUsernames, type UserFormValues } from '../../_lib/user-form';

interface UsernameFieldProps {
  form: UseFormReturn<UserFormValues>;
  availability: NameAvailability;
}

/** Username input with live availability and name-based suggestions (create only). */
export function UsernameField({ form, availability }: UsernameFieldProps) {
  const { control } = form;
  const [typed, firstName, lastName] = useWatch({
    control,
    name: ['username', 'firstName', 'lastName'],
  });
  const username = typed.trim();
  const taken = availability === 'taken';
  const suggestions = suggestUsernames(firstName, lastName).filter((s) => s !== username);
  const showSuggestions = suggestions.length > 0 && (!username || taken);

  return (
    <ControlledFormField
      control={control}
      name="username"
      id={fieldId('username')}
      label={FIELD_LABELS.username}
      required
      marksChange={false}
      prefix="@"
      autoComplete="username"
      placeholder="rajveer.singh"
      tip={USERNAME_RULES}
      hint="Used to sign in. Can’t be changed later."
      suffix={<AvailabilityMark availability={availability} username={username} />}
    >
      {showSuggestions && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[12.5px] text-muted-foreground">
            {taken ? 'Try:' : 'Suggestions:'}
          </span>
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() =>
                form.setValue('username', suggestion, { shouldDirty: true, shouldValidate: true })
              }
              className="h-7 rounded-full bg-secondary px-2.5 text-[13px] font-medium text-secondary-foreground hover:bg-secondary/80"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </ControlledFormField>
  );
}

function AvailabilityMark({
  availability,
  username,
}: {
  availability: NameAvailability;
  username: string;
}) {
  if (availability === 'checking') {
    return (
      <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" aria-label="Checking" />
    );
  }
  if (availability === 'available') {
    return (
      <span className="flex items-center gap-1 text-[12.5px] font-medium text-success">
        <Check className="h-3.5 w-3.5" aria-hidden />
        Available
      </span>
    );
  }
  if (availability === 'taken') {
    return (
      <span role="status" className="text-[12.5px] font-medium text-destructive">
        @{username} is taken
      </span>
    );
  }
  return null;
}
