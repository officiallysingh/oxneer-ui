'use client';

import { useQuery } from '@tanstack/react-query';

import { PROFILE_PICTURE_MAX_BYTES } from '@/lib/files/shrink-image';

const BASE64_MARK = ';base64,';

/** The size of what a data URL holds: four Base64 characters are three bytes. */
function bytesOf(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(BASE64_MARK) + BASE64_MARK.length);
  return Math.floor((base64.length * 3) / 4);
}

/**
 * The picture as a data URL, which is what a registration takes. It is fetched by this site's
 * own route, since the browser may not read another site's image. Null when it cannot be had
 * or is larger than a profile picture may be: the person registers without one.
 */
async function fetchGooglePicture(pictureUrl: string): Promise<string | null> {
  const answer = await fetch(`/api/oidc-picture?url=${encodeURIComponent(pictureUrl)}`);
  if (!answer.ok) return null;

  const { dataUrl } = (await answer.json()) as { dataUrl?: unknown };
  if (typeof dataUrl !== 'string' || bytesOf(dataUrl) > PROFILE_PICTURE_MAX_BYTES) return null;
  return dataUrl;
}

/** The picture Google has of a new person, once it is fetched. Null until then, and without one. */
export function useGooglePicture(pictureUrl: string | null): string | null {
  const picture = useQuery({
    queryKey: ['account', 'google-picture', pictureUrl],
    queryFn: () => fetchGooglePicture(pictureUrl ?? ''),
    enabled: pictureUrl !== null,
    staleTime: Infinity,
    retry: false,
  });
  return picture.data ?? null;
}
