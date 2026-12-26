import { Pill } from '@/components/common/admin/Pill';

import type { SetupEntry } from '../../_lib/setup-tabs';

/** The body of an entry: what it does, what it means, what the platform says besides. */
function EntryWords({ entry }: { entry: SetupEntry }) {
  return (
    <>
      {entry.line && <p className="text-sm text-foreground">{entry.line}</p>}
      {entry.text && <p className="text-[13px] text-muted-foreground">{entry.text}</p>}
      {entry.notes.map((note) => (
        <p key={note} className="text-[13px] text-muted-foreground">
          {note}
        </p>
      ))}
      {entry.quote && (
        <blockquote className="max-h-40 overflow-y-auto whitespace-pre-line rounded-md bg-muted/50 px-3 py-2 text-[13px] text-foreground [overflow-wrap:anywhere]">
          {entry.quote}
        </blockquote>
      )}
    </>
  );
}

/**
 * One thing the setup says: a sentence, or a rule or a step by its name with the platform's words
 * for it. The price rule policies of a price progression policy stand under it, in their order.
 */
export function SetupEntryItem({ entry }: { entry: SetupEntry }) {
  return (
    <li data-slot="setup-entry" className="space-y-1.5 px-4 py-3">
      {entry.name && (
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground">{entry.name}</h3>
          {entry.tag && (
            <Pill tone={entry.tag === 'Mandatory' ? 'outline' : 'muted'}>{entry.tag}</Pill>
          )}
        </div>
      )}
      <EntryWords entry={entry} />
      {entry.parts.length > 0 && (
        <ol
          aria-label={`The price rule policies of ${entry.name ?? 'this policy'}`}
          className="space-y-3 border-l-2 border-border pl-3 pt-1"
        >
          {entry.parts.map((part, index) => (
            <li key={part.key} data-slot="setup-entry-part" className="space-y-1">
              <h4 className="text-[13px] font-semibold text-foreground">
                {index + 1}. {part.name}
              </h4>
              <EntryWords entry={part} />
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}
