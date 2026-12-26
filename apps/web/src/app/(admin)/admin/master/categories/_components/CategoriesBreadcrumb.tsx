import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

import { CATEGORIES } from '../_lib/category-actions';

/** "Categories › {current}" trail for the form pages. */
export function CategoriesBreadcrumb({ current }: { current: string }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
      <ol className="flex items-center gap-1.5">
        <li>
          <Link href={CATEGORIES} className="hover:text-foreground hover:underline">
            Categories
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
