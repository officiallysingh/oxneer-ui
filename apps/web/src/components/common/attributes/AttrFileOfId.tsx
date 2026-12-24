'use client';

import { isApiProblem, type FilePlace } from '@oxneer/api';
import { Skeleton } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { FileList } from '@/components/common/files/FileList';
import { fileQueries } from '@/queries/files';

interface FileOfIdProps {
  place: FilePlace;
  /** The value of a `FILE` property: the id the backend gave the uploaded file. */
  fileId: string;
  /** What to say when the backend no longer has a file of that id. */
  whenGone: string;
}

/** The file a `FILE` property names, read by its id: its name, what it is, and its download. */
export function FileOfId({ place, fileId, whenGone }: FileOfIdProps) {
  const file = useQuery(fileQueries.one(place, fileId));

  if (file.isPending) return <Skeleton className="my-3 h-10 w-full" />;
  if (file.isError) {
    const isGone = isApiProblem(file.error) && file.error.is('blob-not-found');
    return (
      <p role="alert" className="py-3 text-sm text-destructive">
        {isGone ? whenGone : 'The file could not be read. Reload the page to try again.'}
      </p>
    );
  }
  return <FileList files={[file.data]} place={place} />;
}
