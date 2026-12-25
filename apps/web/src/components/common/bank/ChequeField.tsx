'use client';

import { Button, cn, Input, Label } from '@oxneer/ui';
import { FileImage, Loader2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';

import { Picture } from '@/components/common/files/Picture';
import {
  CANCELLED_CHEQUE_MAX_BYTES,
  PICTURE_ACCEPT,
  PictureNotShrinkableError,
  readAsDataUrl,
  shrinkImage,
} from '@/lib/files/shrink-image';

interface ChequeFieldProps {
  /** Unique on the page: the label points at the file input by it. */
  id: string;
  /** An image chosen here and not saved yet, as a data URL; empty while none is chosen. */
  value: string;
  /** The image the backend keeps (`cancelCheckUrl`), shown while none is chosen here. */
  savedAddress?: string | null;
  onChange: (dataUrl: string) => void;
  error?: string;
  disabled?: boolean;
}

const NOT_READ = 'This image could not be read. Choose another one.';

/**
 * The image of a cancelled cheque of a bank account. The backend takes a JPEG, PNG or WebP of at
 * most 300 KB, so a larger photo is made smaller here. The image can be replaced, not removed.
 */
export function ChequeField({
  id,
  value,
  savedAddress,
  onChange,
  error,
  disabled,
}: ChequeFieldProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [isReading, setIsReading] = useState(false);
  const [readProblem, setReadProblem] = useState<string | null>(null);
  const problem = readProblem ?? error;
  const hasImage = Boolean(value || savedAddress);
  const noImage = <FileImage className="h-6 w-6" aria-hidden />;

  async function take(file: File) {
    setReadProblem(null);
    setIsReading(true);
    try {
      const image = await shrinkImage(file, CANCELLED_CHEQUE_MAX_BYTES);
      onChange(await readAsDataUrl(image));
    } catch (failure) {
      setReadProblem(failure instanceof PictureNotShrinkableError ? failure.message : NOT_READ);
    } finally {
      setIsReading(false);
    }
  }

  return (
    <div data-slot="cheque-field" className="space-y-1.5">
      <Label htmlFor={id} className={cn(problem && 'text-destructive')}>
        Cancelled cheque
        <span className="ml-0.5 text-destructive" aria-hidden>
          *
        </span>
      </Label>
      <div
        className={cn(
          'flex flex-wrap items-center gap-3 rounded-md border border-dashed p-3',
          problem ? 'border-destructive' : 'border-border',
        )}
      >
        <span className="grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-muted-foreground">
          {value ? (
            // A data URL of this browser: there is nothing for an image optimiser to fetch.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="The chosen cheque image" className="h-full w-full object-cover" />
          ) : (
            <Picture
              address={savedAddress}
              alt="The saved cheque image"
              fallback={noImage}
              className="h-full w-full"
            />
          )}
        </span>
        <p className="min-w-0 flex-[1_1_140px] text-xs text-muted-foreground">
          JPEG, PNG or WebP. A large photo is made smaller.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => fileInput.current?.click()}
          disabled={disabled || isReading}
        >
          {isReading ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
          {hasImage ? 'Replace image' : 'Choose image'}
        </Button>
        <Input
          id={id}
          ref={fileInput}
          type="file"
          accept={PICTURE_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          disabled={disabled || isReading}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? `${id}-error ${id}-hint` : `${id}-hint`}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void take(file);
            // The same file can be chosen again after a refusal.
            event.target.value = '';
          }}
        />
      </div>
      {problem && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-destructive">
          {problem}
        </p>
      )}
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        It shows the account holder, the number and the IFSC code. It can be replaced, not removed.
      </p>
    </div>
  );
}
