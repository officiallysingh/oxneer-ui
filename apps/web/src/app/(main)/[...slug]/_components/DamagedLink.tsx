import Link from 'next/link';
import { Unlink } from 'lucide-react';
import { Button } from '@oxneer/ui';

import { ListEmptyState } from '@/components/common/admin/ListEmptyState';
import { ROUTES } from '@/lib/routes';

/** An address that is no link of an email: cut off, changed on the way, or never one. */
export function DamagedLink() {
  return (
    <div
      data-slot="email-link-damaged"
      className="flex min-h-[60vh] items-center justify-center px-4"
    >
      <ListEmptyState
        icon={Unlink}
        title="This link doesn’t work"
        hint="It may have been cut off on the way. Open it again from the email, or copy its whole address."
        action={
          <Button asChild>
            <Link href={ROUTES.home}>Browse auctions</Link>
          </Button>
        }
      />
    </div>
  );
}
