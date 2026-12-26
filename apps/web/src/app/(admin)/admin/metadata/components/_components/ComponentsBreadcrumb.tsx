import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

import { COMPONENTS } from '../_lib/component-actions';

/** "Components › {current}" trail for the form pages. */
export function ComponentsBreadcrumb({ current }: { current: string }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
      <ol className="flex items-center gap-1.5">
        <li>
          <Link href={COMPONENTS} className="hover:text-foreground hover:underline">
            Components
          </Link>
        </li>
        <li aria-hidden>
          <ChevronRight className="h-3.5 w-3.5" />
        </li>
        <li aria-current="page" className="truncate text-foreground">
          {current}
        </li>
      </ol>
    </nav>
  );
}
