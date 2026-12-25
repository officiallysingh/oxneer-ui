import { isApiProblem } from '@oxneer/api';

/** Which refusals are about one policy, and how its fields are named on the screen. */
export interface PolicyRefusals {
  /** The codes of the refusals about the policy as a whole. */
  codes: readonly string[];
  /** The label of the field each refused property is shown in. */
  labelOfProperty: Readonly<Record<string, string>>;
}

/**
 * What a refused change of a saved policy says, to be shown beside it: a refusal about the
 * policy as a whole in the backend's sentence, a refused value with the name of its field
 * before it. Null when the refusal is not about the policy.
 */
export function policyRefusalOf(error: unknown, refusals: PolicyRefusals): string | null {
  if (!isApiProblem(error)) return null;
  if (refusals.codes.includes(error.code)) return error.detail;
  const said = error.violations.flatMap((violation) => {
    const label = refusals.labelOfProperty[violation.field ?? ''];
    return label ? [`${label}: ${violation.message}`] : [];
  });
  return said.length > 0 ? said.join(' · ') : null;
}
