import Link from 'next/link';
import { Unlink } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { ROUTES } from '@/lib/routes';

import { PageNote } from '../../auctions/_components/PageNote';

/** An address that is no link of an email: cut off, changed on the way, or never one. */
export function DamagedLink() {
  return (
    <PageNote
      data-slot="email-link-damaged"
      icon={Unlink}
      title="This link doesn’t work"
      action={
        <Button asChild>
          <Link href={ROUTES.home}>Browse auctions</Link>
        </Button>
      }
    >
      <p>
        It may have been cut off on the way. Open it again from the email, or copy its whole
        address.
      </p>
    </PageNote>
  );
}
