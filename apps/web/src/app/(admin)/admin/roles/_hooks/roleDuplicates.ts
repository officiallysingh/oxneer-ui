import { ApiProblem, isApiProblem, type Role } from '@oxneer/api';
import type { QueryClient } from '@tanstack/react-query';

import {
  takenFields,
  takenMessage,
  type RoleFormValues,
  type UniqueRoleField,
} from '../_lib/role-form';
import { roleQueries } from './roleQueries';

/**
 * The refusal of a save, with the taken field named where the backend names none.
 *
 * A role refused as a duplicate (409 `conflict`) comes without a field and without a sentence of
 * its own (BF-00-45). The form checks the three unique fields against the roles it has read, so
 * this refusal means another administrator made or renamed a role meanwhile. The roles are read
 * again and the taken fields are added to the problem as violations: the form then shows them as
 * it shows any other. `ownId` is the role being changed, which is not its own duplicate.
 */
export async function namingWhatIsTaken(
  refusal: unknown,
  sent: Partial<Pick<RoleFormValues, UniqueRoleField>>,
  queryClient: QueryClient,
  ownId?: string,
): Promise<unknown> {
  if (!isApiProblem(refusal) || !refusal.is('conflict')) return refusal;

  try {
    const roles = await queryClient.fetchQuery({ ...roleQueries.list(), staleTime: 0 });
    const others = roles.filter((role: Role) => role.id !== ownId);
    const taken = takenFields({ name: '', label: '', description: '', ...sent }, others);
    if (taken.length === 0) return refusal;

    return new ApiProblem({
      status: refusal.status,
      code: refusal.code,
      title: refusal.title,
      detail: refusal.detail,
      violations: taken.map((field) => ({ field, message: takenMessage(field) })),
    });
  } catch {
    // The roles could not be read: the refusal is told as it came.
    return refusal;
  }
}
