interface FieldNoteProps {
  /** What the field names with `aria-describedby`. */
  id?: string;
  /** What is wrong with what was entered, or null. */
  problem: string | null;
  /** What to enter: shown while nothing is wrong. */
  hint: string;
}

/**
 * The line under a field: its hint, or what is wrong with it. The problem is an element of its
 * own, mounted with its role: a role given later to an element that is already there is not
 * announced by many screen readers.
 */
export function FieldNote({ id, problem, hint }: FieldNoteProps) {
  return (
    <div id={id} data-slot="field-note" className="text-xs">
      {problem ? (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      ) : (
        <p className="text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
