import React from 'react';

import { cn } from '@oxneer/ui';

import { Picture } from '@/components/common/files/Picture';

interface UserAvatarProps {
  /** The picture's address as the backend gives it (`profilePictureUrl`), relative to the API. */
  pictureAddress?: string | null;
  /** A picture that is a whole address or a data URL already. */
  src?: string | null;
  /** The backend leaves a name it does not have as null. */
  firstName?: string | null;
  lastName?: string | null;
  username?: string;
  size?: number;
  className?: string;
}

function initialsOf(firstName?: string | null, lastName?: string | null, username?: string) {
  const f = firstName?.trim()?.[0];
  const l = lastName?.trim()?.[0];
  if (f || l) return `${f ?? ''}${l ?? ''}`.toUpperCase();
  return username?.trim()?.[0]?.toUpperCase() ?? '?';
}

export function UserAvatar({
  pictureAddress,
  src,
  firstName,
  lastName,
  username,
  size = 32,
  className = '',
}: UserAvatarProps) {
  const initials = <span>{initialsOf(firstName, lastName, username)}</span>;

  return (
    <div
      data-slot="user-avatar"
      className={cn(
        'rounded-full overflow-hidden border border-border bg-muted flex items-center justify-center shrink-0 text-muted-foreground font-medium',
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        <Picture address={pictureAddress} alt="" fallback={initials} className="h-full w-full" />
      )}
    </div>
  );
}
