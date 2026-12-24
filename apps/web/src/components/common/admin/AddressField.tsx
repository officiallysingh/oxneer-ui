'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { PIN_CODE, isApiProblem, type Area } from '@oxneer/api';
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
} from '@oxneer/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { placeQueries } from '@/queries/places';

/** A postal address as the backend keeps it. The country is India unless another is sent. */
export interface AddressValue {
  pinCode?: string;
  area?: string;
  city?: string;
  state?: string;
  addressLine1?: string;
  addressLine2?: string;
  landmark?: string;
  country?: string;
}

interface AddressFieldProps {
  value: unknown;
  onChange: (value: AddressValue) => void;
  /** The id of the first input, for a label that points at the field. */
  id?: string;
  /** The id of the element that names the whole address. */
  labelledBy?: string;
  describedBy?: string;
  disabled?: boolean;
}

/** What the lookup of the PIN code came to. */
type Lookup = 'none' | 'looking' | 'filled' | 'unknown' | 'failed';

const PIN_CODE_LENGTH = 6;
/** The value of the entry that lets a person type an area the list does not have. No area has it. */
const NOT_LISTED = '__not-listed__';

const LOOKUP_NOTE: Partial<Record<Lookup, string>> = {
  filled: 'City and state filled in from the PIN code.',
  unknown: 'No city is known for this PIN code. Enter the city and the state yourself.',
  failed: 'The PIN code could not be looked up. Enter the city and the state yourself.',
};

function asAddress(value: unknown): AddressValue {
  const isMap = typeof value === 'object' && value !== null && !Array.isArray(value);
  return isMap ? (value as AddressValue) : {};
}

function namesOf(areas: Area[] | undefined): string[] {
  const names = (areas ?? []).map((area) => area.name ?? '').filter(Boolean);
  return [...new Set(names)].sort((one, other) => one.localeCompare(other));
}

/**
 * A postal address. A whole PIN code is looked up: the city and the state are filled in, and
 * the area is picked from the areas that share the PIN code. Everything stays open to typing,
 * because the lookup knows only what the platform's own lists hold.
 */
export function AddressField({
  value,
  onChange,
  id,
  labelledBy,
  describedBy,
  disabled = false,
}: AddressFieldProps) {
  const address = asAddress(value);
  const pinCode = address.pinCode ?? '';
  const ownId = useId();
  const pinCodeId = id ?? `${ownId}-pin-code`;
  const noteId = `${ownId}-pin-code-note`;
  const client = useQueryClient();
  const [lookup, setLookup] = useState<Lookup>('none');
  const [typesArea, setTypesArea] = useState(false);

  // The lookup answers later: by then the person may have typed into another part, and the
  // field may write to another place (its list entry moved) or be gone.
  const latest = useRef({ address, onChange, isOnScreen: false });
  useEffect(() => {
    latest.current = { address, onChange, isOnScreen: true };
  });
  useEffect(
    () => () => {
      latest.current.isOnScreen = false;
    },
    [],
  );

  const areas = useQuery({
    ...placeQueries.areasOfPinCode(pinCode),
    enabled: PIN_CODE.test(pinCode),
  });
  const areaNames = namesOf(areas.data);
  const picksArea = areaNames.length > 0 && !typesArea;

  const set = (part: keyof AddressValue, text: string) => onChange({ ...address, [part]: text });

  const isStillAskedFor = (digits: string) =>
    latest.current.isOnScreen && latest.current.address.pinCode === digits;

  async function onPinCodeTyped(typed: string) {
    const digits = typed.replace(/\D/g, '').slice(0, PIN_CODE_LENGTH);
    // The city, the state and the area belonged to the PIN code before.
    const cleared = { ...address, pinCode: digits, area: '', city: '', state: '' };
    latest.current.address = cleared;
    onChange(cleared);
    setTypesArea(false);
    if (!PIN_CODE.test(digits)) {
      setLookup('none');
      return;
    }

    setLookup('looking');
    try {
      const [city, sharing] = await Promise.all([
        client.fetchQuery(placeQueries.cityOfPinCode(digits)),
        client.fetchQuery(placeQueries.areasOfPinCode(digits)).catch(() => []),
      ]);
      if (!isStillAskedFor(digits)) return;
      const names = namesOf(sharing);
      latest.current.onChange({
        ...latest.current.address,
        city: city.name ?? '',
        state: city.state?.name ?? '',
        // With one area there is nothing to pick.
        area: names.length === 1 ? (names[0] as string) : '',
      });
      setLookup('filled');
    } catch (error) {
      if (!isStillAskedFor(digits)) return;
      setLookup(isApiProblem(error) && error.is('city-not-found') ? 'unknown' : 'failed');
    }
  }

  function onAreaPicked(picked: string) {
    if (picked === NOT_LISTED) {
      setTypesArea(true);
      set('area', '');
      return;
    }
    set('area', picked);
  }

  const note = LOOKUP_NOTE[lookup];

  return (
    <div
      role="group"
      data-slot="address-field"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className={cn(
        'grid grid-cols-1 gap-4 rounded-lg border border-border bg-muted/10 p-4 sm:grid-cols-2',
        disabled && 'opacity-60',
      )}
    >
      <Part id={pinCodeId} label="PIN code" required>
        <div className="relative">
          <Input
            id={pinCodeId}
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={PIN_CODE_LENGTH}
            value={pinCode}
            disabled={disabled}
            aria-describedby={note ? noteId : undefined}
            onChange={(event) => void onPinCodeTyped(event.target.value)}
            className="pr-9 tabular-nums"
          />
          {lookup === 'looking' && (
            <Loader2
              aria-label="Looking up the PIN code"
              className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground"
            />
          )}
        </div>
        {note && (
          <p
            id={noteId}
            role="status"
            className={cn(
              'text-xs',
              lookup === 'filled' ? 'text-muted-foreground' : 'text-warning',
            )}
          >
            {note}
          </p>
        )}
      </Part>

      <Part id={`${ownId}-area`} label="Area" required>
        {picksArea ? (
          <Select value={address.area ?? ''} onValueChange={onAreaPicked} disabled={disabled}>
            <SelectTrigger id={`${ownId}-area`}>
              <SelectValue placeholder="Select the area…" />
            </SelectTrigger>
            <SelectContent>
              {areaNames.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
              <SelectItem value={NOT_LISTED} className="text-muted-foreground">
                My area is not listed
              </SelectItem>
            </SelectContent>
          </Select>
        ) : (
          <Input
            id={`${ownId}-area`}
            value={address.area ?? ''}
            disabled={disabled}
            autoComplete="address-level3"
            onChange={(event) => set('area', event.target.value)}
          />
        )}
      </Part>

      <Part id={`${ownId}-city`} label="Town or city" required>
        <Input
          id={`${ownId}-city`}
          value={address.city ?? ''}
          disabled={disabled}
          autoComplete="address-level2"
          onChange={(event) => set('city', event.target.value)}
        />
      </Part>

      <Part id={`${ownId}-state`} label="State" required>
        <Input
          id={`${ownId}-state`}
          value={address.state ?? ''}
          disabled={disabled}
          autoComplete="address-level1"
          onChange={(event) => set('state', event.target.value)}
        />
      </Part>

      <Part
        id={`${ownId}-line-1`}
        label="Flat, house number, building, company"
        required
        className="sm:col-span-2"
      >
        <Input
          id={`${ownId}-line-1`}
          value={address.addressLine1 ?? ''}
          disabled={disabled}
          autoComplete="address-line1"
          onChange={(event) => set('addressLine1', event.target.value)}
        />
      </Part>

      <Part
        id={`${ownId}-line-2`}
        label="Street, sector, village"
        required
        className="sm:col-span-2"
      >
        <Input
          id={`${ownId}-line-2`}
          value={address.addressLine2 ?? ''}
          disabled={disabled}
          autoComplete="address-line2"
          onChange={(event) => set('addressLine2', event.target.value)}
        />
      </Part>

      <Part id={`${ownId}-landmark`} label="Landmark" className="sm:col-span-2">
        <Input
          id={`${ownId}-landmark`}
          value={address.landmark ?? ''}
          disabled={disabled}
          onChange={(event) => set('landmark', event.target.value)}
        />
      </Part>
    </div>
  );
}

interface PartProps {
  id: string;
  label: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

function Part({ id, label, required = false, className, children }: PartProps) {
  return (
    <div className={cn('space-y-1', className)}>
      <Label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
        {required && (
          <span className="ml-0.5 text-destructive" aria-hidden>
            *
          </span>
        )}
      </Label>
      {children}
    </div>
  );
}
