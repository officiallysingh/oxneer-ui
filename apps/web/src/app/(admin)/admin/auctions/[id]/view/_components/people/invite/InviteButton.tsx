import { UserPlus } from 'lucide-react';
import { Button, cn } from '@oxneer/ui';

/** "Invite people", in the bar above the list and, on a phone, in the footer under it. */
export function InviteButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <Button type="button" onClick={onClick} className={cn(className)}>
      <UserPlus aria-hidden />
      Invite people
    </Button>
  );
}
