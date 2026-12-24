'use client';

import { ExternalLink } from 'lucide-react';
import { cn } from '@oxneer/ui';

import { ICON_REGISTRY } from '@/components/common/iconRegistry';
import { safeHref, shownTextOf, splitMulti } from '@/lib/attributes/values';

import { FileOfId } from './AttrFileOfId';
import type { LookProps } from './AttrValueLooks';
import { Affixed, Empty, NAMED_ICONS } from './AttrValueParts';
import { useAttrValues } from './AttrValuesContext';

/** The file a `FILE` property names: read from the record's place of property files. */
export function AttrValueFile({ fileId }: { fileId: string }) {
  const { filePlace } = useAttrValues();
  if (!filePlace || !fileId) return <Empty text="The file cannot be shown here." />;

  return (
    <div data-slot="attr-value-file" className="rounded-md border border-border px-3">
      <FileOfId place={filePlace} fileId={fileId} whenGone="This file is no longer there." />
    </div>
  );
}

const PICTURE_SIZE: Record<string, string> = {
  xs: 'h-8 w-8',
  sm: 'h-12 w-12',
  md: 'h-16 w-16',
  lg: 'h-24 w-24',
  xl: 'h-40 w-40',
  full: 'h-auto w-full',
};

const PICTURE_SHAPE: Record<string, string> = {
  square: 'rounded-none',
  rounded: 'rounded-md',
  circle: 'rounded-full',
};

const PICTURE_FIT: Record<string, string> = {
  cover: 'object-cover',
  contain: 'object-contain',
  fill: 'object-fill',
};

function pictureAddressOf(text: string): string | null {
  return text.startsWith('data:image/') ? text : safeHref(text);
}

interface PicturesLookProps extends LookProps {
  /** `image-grid`: the value holds several addresses in one text. */
  several: boolean;
  value: unknown;
}

/**
 * A picture a text names by its address on the web (not a `FILE`: that is a file of the backend
 * and goes through `AttrValueFile`). A text that is no address is shown as text.
 */
export function PicturesLook({ raw, value, attrs, label, several }: PicturesLookProps) {
  const texts = several ? splitMulti(value) : [raw];
  const addresses = texts.map(pictureAddressOf).filter((address) => address !== null);
  if (addresses.length === 0) return <span className="text-sm text-foreground">{raw}</span>;

  const look = cn(
    'border border-border/40 bg-muted',
    PICTURE_SIZE[attrs['list:image.size'] ?? 'md'] ?? PICTURE_SIZE.md,
    PICTURE_SHAPE[attrs['list:image.shape'] ?? 'rounded'] ?? PICTURE_SHAPE.rounded,
    PICTURE_FIT[attrs['list:image.fit'] ?? 'cover'] ?? PICTURE_FIT.cover,
  );

  return (
    <span className="flex flex-wrap gap-2">
      {addresses.map((address, index) => (
        // An address anywhere on the web, so Next's image optimiser is not set up for it.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={address + index}
          src={address}
          alt={label}
          loading="lazy"
          className={look}
          onError={(event) => {
            event.currentTarget.style.display = 'none';
          }}
        />
      ))}
    </span>
  );
}

/** The value is the name of an icon. An unknown name is shown as text. */
export function IconLook({ name }: { name: string }) {
  const Icon = NAMED_ICONS[name] ?? ICON_REGISTRY[name];
  if (!Icon) return <span className="text-sm text-foreground">{name}</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-foreground">
      <Icon className="h-5 w-5" aria-hidden />
      <span className="sr-only">{name}</span>
    </span>
  );
}

function addressToFollow(raw: string, to: LinkLookProps['to']): string | null {
  if (to === 'email') return `mailto:${raw.trim()}`;
  if (to === 'phone') return `tel:${raw.replace(/[^\d+]/g, '')}`;
  return safeHref(raw);
}

interface LinkLookProps extends LookProps {
  to: 'link' | 'email' | 'phone';
}

/** A link to a page, to an email or to a call. An address that is not safe to follow stays text. */
export function LinkLook({ raw, attrs, options, to }: LinkLookProps) {
  const address = addressToFollow(raw, to);
  if (!address) return <span className="text-sm text-foreground">{raw}</span>;

  const opensNewTab = to === 'link' && attrs['list:link.new-tab'] !== 'false';
  const words = (to === 'link' && attrs['list:link.label']) || shownTextOf(raw, attrs, options);

  return (
    <Affixed attrs={attrs}>
      <a
        href={address}
        target={opensNewTab ? '_blank' : undefined}
        rel={opensNewTab ? 'noopener noreferrer' : undefined}
        className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        {words}
        {opensNewTab && <ExternalLink className="h-3 w-3" aria-hidden />}
        {opensNewTab && <span className="sr-only">(opens in a new tab)</span>}
      </a>
    </Affixed>
  );
}
