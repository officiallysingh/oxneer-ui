import { stepLine, type SavedStep, type StepPhase } from '../../../_lib/wizard/workflow-steps';
import { NO_STEPS } from './StepDrafts';
import { StepLineRow } from './StepLineRow';

/** The steps of a phase that are saved, in the order the platform gives them. */
export function SavedSteps({ steps, phase }: { steps: SavedStep[]; phase: StepPhase }) {
  if (steps.length === 0) {
    return <p className="text-xs leading-snug text-muted-foreground">{NO_STEPS}</p>;
  }
  return (
    <ul className="space-y-1.5">
      {steps.map((step) => (
        <StepLineRow
          key={step.id}
          name={step.name}
          kindLabel={step.kindLabel}
          line={stepLine(step, phase)}
        />
      ))}
    </ul>
  );
}
