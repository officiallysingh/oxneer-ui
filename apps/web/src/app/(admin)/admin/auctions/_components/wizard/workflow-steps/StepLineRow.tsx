import type { ReactNode } from 'react';

/**
 * One step of a phase in a line: its name, its kind, what is asked and by when. A saved step's
 * line is the platform's; a step not sent yet has the screen's.
 */
export function StepLineRow({
  name,
  kindLabel,
  line,
  note = null,
  children,
}: {
  name: string;
  kindLabel: string;
  /** Of a step not sent yet: "Mandatory · due 24 hours before the start". Of a saved one: the platform's line. */
  line: ReactNode;
  /** What else is to know about the step, after its line. */
  note?: string | null;
  /** What can be done with the step, at the end of its line. */
  children?: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border px-3 py-1.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-foreground" title={name}>
          {name}
        </p>
        <div className="text-[11px] leading-snug text-muted-foreground">
          {/* A step still named after its kind says the kind once. */}
          {kindLabel !== name && <span>{kindLabel} · </span>}
          <span>{line}</span>
          {note && <span> · {note}</span>}
        </div>
      </div>
      {children}
    </li>
  );
}
