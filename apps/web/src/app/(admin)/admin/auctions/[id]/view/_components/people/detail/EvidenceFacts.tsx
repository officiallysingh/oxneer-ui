import type { ReactNode } from 'react';

/** What was given on a step, as label and value pairs: "Reference · UTR 4029…". */
export function EvidenceFacts({ children }: { children: ReactNode }) {
  return (
    <dl
      data-slot="evidence-facts"
      className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm"
    >
      {children}
    </dl>
  );
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-xs font-medium leading-5 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-foreground">{children}</dd>
    </>
  );
}
