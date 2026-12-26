'use client';

import { useMemo } from 'react';
import { filesOfAuction, type FilePlace } from '@oxneer/api';
import { useQuery } from '@tanstack/react-query';

import { groupFiles, type AuctionFiles } from '../_lib/auction-files';
import { publicAuctionQueries } from './publicAuctionQueries';
import { useReader } from './useReader';

export interface AuctionFilesRead {
  /** The place the files are read at: their content is loaded from there. */
  place: FilePlace;
  /** The files in their three groups; all empty until they are read. */
  files: AuctionFiles;
  isLoading: boolean;
  /** Why the files could not be read; the rest of the page does not depend on them. */
  problem: unknown;
  readAgain: () => void;
}

/**
 * The pictures, videos and documents of an auction the page shows. `isShown` is false until the
 * auction itself is read: an auction the backend does not show has no files to ask for.
 */
export function useAuctionFiles(auctionId: string, isShown: boolean): AuctionFilesRead {
  const { reader, isKnown } = useReader();
  const read = useQuery({
    ...publicAuctionQueries.files(auctionId, reader),
    enabled: isKnown && isShown,
  });
  const files = useMemo(() => groupFiles(read.data), [read.data]);
  const place = useMemo(() => filesOfAuction(auctionId), [auctionId]);

  return {
    place,
    files,
    isLoading: read.isPending && isShown,
    problem: read.data ? null : read.error,
    readAgain: () => void read.refetch(),
  };
}
