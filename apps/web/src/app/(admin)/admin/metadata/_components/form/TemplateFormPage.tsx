import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Skeleton } from '@oxneer/ui';

/** The list a form page belongs to. */
export interface ListLink {
  href: string;
  label: string;
}

interface TemplateFormPageProps {
  list: ListLink;
  title: string;
  description: ReactNode;
  children: ReactNode;
}

/** The frame of a template's form pages: where one is, what the page is for, the form. */
export function TemplateFormPage({ list, title, description, children }: TemplateFormPageProps) {
  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-5">
      <header className="flex flex-col gap-2.5">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          <ol className="flex items-center gap-1.5">
            <li className="shrink-0">
              <Link href={list.href} className="hover:text-foreground hover:underline">
                {list.label}
              </Link>
            </li>
            <li aria-hidden className="shrink-0">
              <ChevronRight className="h-3.5 w-3.5" />
            </li>
            <li aria-current="page" className="min-w-0 truncate text-foreground">
              {title}
            </li>
          </ol>
        </nav>
        <div>
          <h1 className="font-display text-2xl font-semibold text-foreground">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
      </header>
      {children}
    </div>
  );
}

/** What stands in for the form while the template is read. `what` is what is read: "component". */
export function TemplateFormSkeleton({ what }: { what: string }) {
  return (
    <div aria-busy="true" aria-label={`Loading ${what}`} className="space-y-6">
      <div className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-full md:w-1/2" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-10 w-full md:w-1/2" />
      </div>
      <div className="space-y-2.5 rounded-xl border border-border bg-card p-4 sm:p-6">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}
