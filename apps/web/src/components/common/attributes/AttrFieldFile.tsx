'use client';

import { X } from 'lucide-react';
import type { FilePlace } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import { FileUpload } from '@/components/common/files/FileUpload';
import { useFileUploads } from '@/hooks/useFiles';
import { textOf } from '@/lib/attributes/form-values';

import { FileOfId } from './AttrFileOfId';
import { useAttrForm, useIsOnScreen, useLatest } from './AttrFormContext';
import { isLocked, type AttrControlProps } from './AttrFieldParts';

/**
 * A file: its value is the id the backend gave the uploaded file. The place of a record's
 * property files only takes uploads and reads: a file counts once the saved record names it, so
 * taking it away here is taking its id out of the value, and nothing is deleted.
 */
export function AttrFieldFile(props: AttrControlProps) {
  const { filePlace } = useAttrForm();
  if (!filePlace) {
    return <p className="text-sm text-muted-foreground">A file can be added once this is saved.</p>;
  }
  return <FileOfPlace {...props} place={filePlace} />;
}

function FileOfPlace(props: AttrControlProps & { place: FilePlace }) {
  const { label, value, onChange, place, attrs, required } = props;
  const fileId = textOf(value);
  const locked = isLocked(props);

  // An upload answers later: by then its list entry may have moved (another path to write to)
  // or may be gone.
  const isOnScreen = useIsOnScreen();
  const change = useLatest(onChange);

  const { uploads, pick, retry, dismiss } = useFileUploads(place, {
    onUploaded: (written) => {
      if (written.id && isOnScreen()) change.current(written.id);
    },
  });

  return (
    <div data-slot="attr-field-file" className="space-y-2">
      {fileId && (
        <div className="flex items-start gap-2 rounded-md border border-border px-3">
          <div className="min-w-0 flex-1">
            <FileOfId
              place={place}
              fileId={fileId}
              whenGone="This file can no longer be used. Upload it again."
            />
          </div>
          {!locked && !required && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-2.5 shrink-0"
              aria-label={`Remove the file of ${label}`}
              onClick={() => onChange(undefined)}
            >
              <X className="h-4 w-4" aria-hidden />
              Remove
            </Button>
          )}
        </div>
      )}
      {!locked && (
        <FileUpload
          uploads={uploads}
          onPick={pick}
          onRetry={retry}
          onDismiss={dismiss}
          accept={attrs['html:accept']}
          multiple={false}
          hint={fileId ? 'Uploading another file replaces this one.' : undefined}
        />
      )}
    </div>
  );
}
