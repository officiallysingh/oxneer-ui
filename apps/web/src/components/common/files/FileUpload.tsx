'use client';

import { useId, useRef, useState, type DragEvent } from 'react';
import { AlertCircle, Loader2, Upload as UploadIcon, X } from 'lucide-react';
import { Button, Checkbox, Input, Label, cn } from '@oxneer/ui';

import { formatFileSize } from '@/lib/files/file-size';
import { ACCEPTED_FILES, type Upload } from '@/lib/files/uploads';

interface FileUploadProps {
  /** The files on their way and the refused ones (`useFileUploads`). */
  uploads: Upload[];
  onPick: (files: File[], options: { asDocument: boolean }) => void;
  onRetry: (key: string) => void;
  onDismiss: (key: string) => void;
  /** What this place takes, in words. Left out: what every place takes. */
  hint?: string;
  /** For the file dialog only. What a file really is, the backend reads from its content. */
  accept?: string;
  /** Whether several files can be picked at once. They are still sent one after another. */
  multiple?: boolean;
  /** Offers to keep images as documents (a photographed certificate). */
  offerAsDocument?: boolean;
  disabled?: boolean;
  className?: string;
}

/** Picks files, by the button or by dropping them, and shows each on its way to the backend. */
export function FileUpload({
  uploads,
  onPick,
  onRetry,
  onDismiss,
  hint = ACCEPTED_FILES,
  accept,
  multiple = true,
  offerAsDocument = false,
  disabled = false,
  className,
}: FileUploadProps) {
  const input = useRef<HTMLInputElement>(null);
  const asDocumentId = useId();
  const [asDocument, setAsDocument] = useState(false);
  const [isDraggedOver, setIsDraggedOver] = useState(false);

  function pick(files: FileList | null) {
    if (disabled || !files || files.length === 0) return;
    const picked = multiple ? [...files] : [...files].slice(0, 1);
    onPick(picked, { asDocument: offerAsDocument && asDocument });
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDraggedOver(false);
    pick(event.dataTransfer.files);
  }

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!disabled) setIsDraggedOver(true);
  }

  return (
    <div data-slot="file-upload" className={cn('space-y-3', className)}>
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={() => setIsDraggedOver(false)}
        className={cn(
          'flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 px-4 py-5 text-center transition-colors',
          isDraggedOver && 'border-primary bg-primary/5',
          disabled && 'opacity-60',
        )}
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => input.current?.click()}
        >
          <UploadIcon className="h-4 w-4" aria-hidden />
          {multiple ? 'Choose files' : 'Choose a file'}
        </Button>
        <p className="text-sm text-muted-foreground">
          {multiple ? 'or drop them here' : 'or drop it here'}
        </p>
        <p className="max-w-prose text-xs text-muted-foreground">{hint}</p>
        <Input
          ref={input}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden
          className="sr-only"
          onChange={(event) => {
            pick(event.target.files);
            // So that picking the same file again (after a refusal) is noticed.
            event.target.value = '';
          }}
        />
      </div>

      {offerAsDocument && (
        <div className="flex items-start gap-2">
          <Checkbox
            id={asDocumentId}
            checked={asDocument}
            disabled={disabled}
            onCheckedChange={(checked) => setAsDocument(checked === true)}
            className="mt-0.5"
          />
          <div className="space-y-0.5">
            <Label htmlFor={asDocumentId} className="text-sm font-medium">
              Keep pictures as documents
            </Label>
            <p className="text-xs text-muted-foreground">
              For a photographed certificate or receipt: it is shown among the documents, not among
              the pictures.
            </p>
          </div>
        </div>
      )}

      {uploads.length > 0 && (
        <ul aria-label="Uploads" aria-live="polite" className="space-y-2">
          {uploads.map((upload) => (
            <UploadRow key={upload.key} upload={upload} onRetry={onRetry} onDismiss={onDismiss} />
          ))}
        </ul>
      )}
    </div>
  );
}

interface UploadRowProps {
  upload: Upload;
  onRetry: (key: string) => void;
  onDismiss: (key: string) => void;
}

function UploadRow({ upload, onRetry, onDismiss }: UploadRowProps) {
  const { file, refusal } = upload;

  return (
    <li
      data-state={upload.state}
      className={cn(
        'flex items-start gap-3 rounded-lg border border-border bg-card px-3 py-2',
        refusal && 'border-destructive/40',
      )}
    >
      <div className="mt-0.5 shrink-0">
        {refusal ? (
          <AlertCircle className="h-4 w-4 text-destructive" aria-hidden />
        ) : (
          <Loader2
            className={cn(
              'h-4 w-4 text-muted-foreground',
              upload.state === 'uploading' && 'motion-safe:animate-spin',
            )}
            aria-hidden
          />
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="truncate text-sm font-medium text-foreground" title={file.name}>
          {file.name}
        </p>
        {refusal ? (
          <>
            <p role="alert" className="text-sm text-destructive">
              {refusal.message}
            </p>
            {refusal.hint && <p className="text-xs text-muted-foreground">{refusal.hint}</p>}
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            {formatFileSize(file.size)} · {upload.state === 'uploading' ? 'Uploading…' : 'Waiting…'}
          </p>
        )}
      </div>

      {refusal && (
        <div className="flex shrink-0 items-center gap-1">
          {refusal.canRetry && (
            <Button type="button" variant="outline" size="sm" onClick={() => onRetry(upload.key)}>
              Try again
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label={`Dismiss ${file.name}`}
            onClick={() => onDismiss(upload.key)}
          >
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      )}
    </li>
  );
}
