import { Card, CardContent, CardDescription, CardHeader } from '@oxneer/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { BrandLogo } from '@/components/common/BrandLogo';

import { AuthSidePanel } from './AuthSidePanel';

interface AuthPageProps {
  /** Beside the form on wide screens: what the screen is for, in a sentence. */
  panelTitle: string;
  panelDescription: string;
  /** Above the form. */
  title: string;
  description?: ReactNode;
  /** The form. */
  children: ReactNode;
  /** Under the form: the way to a neighbouring screen ("Don't have an account? Sign up"). */
  footer?: ReactNode;
}

/** The frame of every screen around signing in: the panel on wide screens, and the form in a card. */
export function AuthPage({
  panelTitle,
  panelDescription,
  title,
  description,
  children,
  footer,
}: AuthPageProps) {
  return (
    <div className="flex min-h-screen">
      <AuthSidePanel title={panelTitle} description={panelDescription} />

      <main className="flex w-full items-center justify-center bg-background p-6 sm:p-12 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center lg:hidden">
            <Link href="/" className="mb-6 inline-flex items-center" aria-label="Oxneer home">
              <BrandLogo className="h-9" />
            </Link>
          </div>

          <Card className="border-0 shadow-xl">
            <CardHeader className="space-y-1 pb-4 text-center">
              {/* The page's one title: the card's own title is a third-level heading. */}
              <h1 className="text-2xl font-bold leading-none tracking-tight">{title}</h1>
              {description && <CardDescription>{description}</CardDescription>}
            </CardHeader>
            <CardContent>
              {children}
              {footer && <div className="mt-6 text-center text-sm">{footer}</div>}
            </CardContent>
          </Card>

          <p className="mt-8 text-center text-xs text-muted-foreground">
            By continuing, you agree to use Oxneer in accordance with your organization&apos;s
            policies.
          </p>
        </div>
      </main>
    </div>
  );
}

interface AuthPageLinkProps {
  /** What comes before the link: "Don't have an account?" */
  lead?: string;
  href: string;
  children: ReactNode;
}

/** The link under a form of these screens. */
export function AuthPageLink({ lead, href, children }: AuthPageLinkProps) {
  return (
    <>
      {lead && <span className="text-muted-foreground">{lead} </span>}
      <Link
        href={href}
        className="font-medium text-primary underline-offset-4 transition-colors hover:text-primary/90 hover:underline"
      >
        {children}
      </Link>
    </>
  );
}
