/**
 * The id of a step's form. The form stands in the dialog's body and the button that sends it in
 * the dialog's foot, which does not scroll away: the button names the form by this id.
 */
export const formIdOf = (stepId: string) => `step-form-${stepId}`;
