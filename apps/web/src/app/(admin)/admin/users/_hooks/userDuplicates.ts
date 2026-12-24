import { ApiProblem, isApiProblem, isUserAvailable, type FieldViolation } from '@oxneer/api';

import { api } from '@/lib/api';

import type { UserFormValues } from '../_lib/user-form';

/** What no two users may share. */
type UniqueField = 'username' | 'emailId' | 'mobileNo';

const TAKEN: Record<UniqueField, (value: string) => string> = {
  username: (username) => `@${username} is already taken`,
  emailId: () => 'Another user already has this email address',
  mobileNo: () => 'Another user already has this mobile number',
};

/**
 * The refusal of a save, with the taken field named where the backend names none.
 *
 * A user refused as a duplicate (409 `conflict`) comes without a field, and for a username or a
 * mobile number without a sentence of its own (BF-00-40). So each value that was sent and must be
 * unique is asked for, and the taken ones are added to the problem as violations: the form then
 * shows them as it shows any other. Give only what the request sent: a user's own saved email
 * counts as taken too.
 */
export async function namingWhatIsTaken(
  refusal: unknown,
  sent: Partial<Pick<UserFormValues, UniqueField>>,
): Promise<unknown> {
  if (!isApiProblem(refusal) || !refusal.is('conflict')) return refusal;

  try {
    const asked = (Object.keys(TAKEN) as UniqueField[]).filter((field) => !!sent[field]);
    const violations = await Promise.all(
      asked.map((field) => violationIfTaken(field, sent[field] ?? '')),
    );
    const taken = violations.filter((violation) => violation !== null);
    if (taken.length === 0) return refusal;

    return new ApiProblem({
      status: refusal.status,
      code: refusal.code,
      title: refusal.title,
      detail: refusal.detail,
      violations: taken,
    });
  } catch {
    // The question could not be asked: the refusal is told as it came.
    return refusal;
  }
}

async function violationIfTaken(field: UniqueField, value: string): Promise<FieldViolation | null> {
  const isFree = await isUserAvailable(api, { [field]: value });
  return isFree ? null : { field, message: TAKEN[field](value) };
}
