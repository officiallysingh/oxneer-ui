/** The form of a bank: its values, its rules, how they become a request, and the search of the list. */
import type { Bank, BankChange, BankCreation } from '@oxneer/api';
import { z } from 'zod';

/** What the form is open for: a new bank, or a saved one to change. */
export type BankTarget = { kind: 'new' } | { kind: 'saved'; saved: Bank };

/** The fields are named as the backend names them. */
export interface BankFormValues {
  name: string;
  ifscPrefix: string;
}

// The backend's rules (`BankCreationRQ`, `BankUpdationRQ`).
const NAME_MAX = 256;
const NAME_PATTERN = /^[a-zA-Z &.()-]+$/;
const IFSC_PREFIX_PATTERN = /^[A-Z]{4}$/;

export function bankValuesOf(target: BankTarget): BankFormValues {
  if (target.kind === 'new') return { name: '', ifscPrefix: '' };
  return { name: target.saved.name, ifscPrefix: target.saved.ifscPrefix };
}

/**
 * The rules of the form. The backend answers a name or a prefix that is taken with a conflict
 * that names no field (BF-00-45); every bank is read, so each is said at its field before
 * anything is sent.
 */
export function bankRules(target: BankTarget, banks: readonly Bank[]) {
  const ownId = target.kind === 'saved' ? target.saved.id : null;
  const others = banks.filter((bank) => bank.id !== ownId);

  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, 'Enter a name')
        .max(NAME_MAX, `${NAME_MAX} characters at most`)
        .regex(NAME_PATTERN, 'Letters, spaces and & . ( ) - only'),
      ifscPrefix: z
        .string()
        .transform((typed) => typed.trim().toUpperCase())
        .pipe(
          z
            .string()
            .min(1, 'Enter the IFSC prefix')
            .regex(IFSC_PREFIX_PATTERN, 'Four letters, as in HDFC'),
        ),
    })
    .superRefine((values, context) => {
      const name = values.name.toLowerCase();
      if (others.some((bank) => bank.name.toLowerCase() === name)) {
        context.addIssue({ code: 'custom', path: ['name'], message: 'Another bank has this name' });
      }
      const withPrefix = others.find((bank) => bank.ifscPrefix === values.ifscPrefix);
      if (withPrefix) {
        context.addIssue({
          code: 'custom',
          path: ['ifscPrefix'],
          message: `${withPrefix.name} has this prefix`,
        });
      }
    });
}

export function bankCreationOf(values: BankFormValues): BankCreation {
  return { name: values.name, ifscPrefix: values.ifscPrefix };
}

/** What differs from the saved bank. Empty when nothing does: the backend refuses a change of nothing. */
export function bankChangeOf(values: BankFormValues, saved: Bank): BankChange {
  return {
    ...(values.name !== saved.name && { name: values.name }),
    ...(values.ifscPrefix !== saved.ifscPrefix && { ifscPrefix: values.ifscPrefix }),
  };
}

/** The banks whose name or prefix holds what was typed. The banks are read whole, so the search is the screen's. */
export function searchedBanks(banks: readonly Bank[], query: string): Bank[] {
  const typed = query.trim().toLowerCase();
  if (!typed) return [...banks];
  return banks.filter(
    (bank) =>
      bank.name.toLowerCase().includes(typed) || bank.ifscPrefix.toLowerCase().includes(typed),
  );
}
