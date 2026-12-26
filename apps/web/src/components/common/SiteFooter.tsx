'use client';

import Link from 'next/link';

import { BrandLogo } from '@/components/common/BrandLogo';
import { useSession } from '@/hooks/useSession';

interface FooterLink {
  label: string;
  href: string;
}

const AUCTION_LINKS: FooterLink[] = [
  { label: 'Browse auctions', href: '/#auctions' },
  { label: 'How it works', href: '/#how-it-works' },
];
const VISITOR_LINKS: FooterLink[] = [
  { label: 'Sign in', href: '/sign-in' },
  { label: 'Create account', href: '/signup' },
];
const MEMBER_LINKS: FooterLink[] = [{ label: 'Profile', href: '/profile' }];
const SUPPORT_LINKS: FooterLink[] = [
  { label: 'Help & contact', href: 'mailto:support@oxneer.com' },
];

/** The account links follow the session, as the navigation bar does. None while it is not known. */
function useAccountLinks(): FooterLink[] {
  const session = useSession();
  if (session.isLoading) return [];
  return session.isSignedIn ? MEMBER_LINKS : VISITOR_LINKS;
}

function FooterColumn({ title, links }: { title: string; links: FooterLink[] }) {
  return (
    <div>
      <h4 className="font-body text-xs font-semibold text-foreground uppercase tracking-wider mb-4">
        {title}
      </h4>
      <ul className="space-y-2.5">
        {links.map((link) => (
          <li key={link.label}>
            <Link
              href={link.href}
              className="font-body text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const SiteFooter = () => {
  const accountLinks = useAccountLinks();

  return (
    <footer className="border-t border-border bg-card">
      <div className="container mx-auto px-6 py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center mb-4">
              <BrandLogo className="h-7" />
            </div>
            <p className="font-body text-sm text-muted-foreground leading-relaxed">
              Auction management and participation — from listing and workflows to live bidding.
            </p>
          </div>

          <FooterColumn title="Auctions" links={AUCTION_LINKS} />
          <FooterColumn title="Account" links={accountLinks} />
          <FooterColumn title="Support" links={SUPPORT_LINKS} />
        </div>

        <div className="mt-10 pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="font-body text-xs text-muted-foreground">
            © {new Date().getFullYear()} Oxneer Technologies. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default SiteFooter;
