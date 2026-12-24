'use client';

import { useState, type ReactNode } from 'react';
import { cn } from '@oxneer/ui';

import { API_URL } from '@/lib/api';

interface PictureProps {
  /**
   * The picture's address as the backend gives it, relative to the API: a `profilePictureUrl`, a
   * `pictureUrl`, a file's content address. Used as it comes, its `?v=` included. Null or left
   * out: there is no picture.
   */
  address: string | null | undefined;
  /** What the picture shows. Empty where the name is written beside it anyway. */
  alt: string;
  /**
   * Shown while there is no picture and when the address answers none. A profile picture's
   * address is there also for a user who has none: it then answers 404.
   */
  fallback: ReactNode;
  className?: string;
}

/** A picture kept by the backend. It is loaded with the viewer's session, only when it is seen. */
export function Picture({ address, alt, fallback, className }: PictureProps) {
  // The address that failed is kept, not a yes or no: a new address (a new picture) is tried again.
  const [failedAddress, setFailedAddress] = useState<string | null>(null);

  if (!address || failedAddress === address) return <>{fallback}</>;

  return (
    // The picture comes from the API with the session's cookie, so Next's image optimiser cannot fetch it.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      data-slot="picture"
      src={`${API_URL}${address}`}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailedAddress(address)}
      className={cn('object-cover', className)}
    />
  );
}
