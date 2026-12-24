'use client';

import { CheckCircle2, Star, XCircle } from 'lucide-react';
import { cn } from '@oxneer/ui';

import {
  parseToneMap,
  shownTextOf,
  splitMulti,
  type AttrOption,
  type AttrTone,
} from '@/lib/attributes/values';

import { numberOf } from './AttrFieldParts';
import { OUTLINE_TONES, SOFT_TONES, SOLID_TONES } from './AttrValueParts';

/** What every look of a single value gets. */
export interface LookProps {
  /** The value as text. */
  raw: string;
  attrs: Readonly<Record<string, string>>;
  /** The values the property chooses from, with their labels, if it has any. */
  options: AttrOption[] | null;
  /** The words a bar or a picture is named by. */
  label: string;
}

const BADGE_SIZE: Record<string, string> = {
  sm: 'h-5 px-1.5 text-[10px]',
  md: 'h-[22px] px-2.5 text-xs',
  lg: 'h-7 px-3 text-sm',
};

const PALETTES: Record<string, Record<AttrTone, string>> = {
  soft: SOFT_TONES,
  solid: SOLID_TONES,
  outline: OUTLINE_TONES,
};

interface BadgesLookProps extends LookProps {
  look: 'badge' | 'pill' | 'tags';
  value: unknown;
}

/** A badge, a pill, or one tag for each of several values kept in one text. */
export function BadgesLook({ raw, value, attrs, options, look }: BadgesLookProps) {
  const values = look === 'tags' ? splitMulti(value) : [raw];
  const toneOfValue = parseToneMap(attrs['list:badge.color-map']);
  const toneOtherwise = toneWithoutMapOf(attrs['list:badge.color'], look);
  const variant = attrs['list:badge.variant'] ?? 'soft';
  const palette = PALETTES[variant] ?? SOFT_TONES;

  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {values.map((one) => (
        <span
          key={one}
          className={cn(
            'inline-flex items-center gap-1.5 whitespace-nowrap border font-semibold',
            look === 'badge' ? 'rounded-md' : 'rounded-full',
            variant === 'outline' ? 'bg-transparent' : 'border-transparent',
            BADGE_SIZE[attrs['list:badge.size'] ?? 'md'] ?? BADGE_SIZE.md,
            palette[toneOfValue[one] ?? toneOtherwise],
          )}
        >
          {attrs['list:badge.dot'] === 'true' && (
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
          )}
          {attrs['list:prefix']}
          {shownTextOf(one, attrs, options)}
          {attrs['list:suffix']}
        </span>
      ))}
    </span>
  );
}

/** The tone of a value the colour map does not name: the one asked for, else by the look. */
function toneWithoutMapOf(asked: string | undefined, look: BadgesLookProps['look']): AttrTone {
  if (asked === undefined) return look === 'tags' ? 'muted' : 'primary';
  return asked in SOFT_TONES ? (asked as AttrTone) : 'primary';
}

/** Every option, the chosen ones marked. */
export function OptionsLook({ options, value }: { options: AttrOption[]; value: unknown }) {
  const chosen = new Set(splitMulti(value));
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {options.map((option) => (
        <span
          key={option.value}
          className={cn(
            'rounded-full border px-3 py-1 text-xs font-medium',
            chosen.has(option.value)
              ? 'border-primary bg-primary/15 text-primary'
              : 'border-border text-muted-foreground',
          )}
        >
          {chosen.has(option.value) && <span className="sr-only">Selected: </span>}
          {option.label}
        </span>
      ))}
    </span>
  );
}

/** The colour as a dot with its name; among all the colours to choose from, unless switched off. */
export function SwatchesLook({ raw, attrs, colours }: LookProps & { colours: string[] }) {
  const amongAll = colours.length > 0 && attrs['list:swatch.show-all'] !== 'false';
  const shown = amongAll ? colours : [raw];

  return (
    <span className="inline-flex flex-wrap gap-2">
      {shown.map((colour) => {
        const isChosen = colour === raw;
        return (
          <span
            key={colour}
            className={cn(
              'flex items-center gap-1.5 rounded-lg border-2 border-transparent p-1',
              amongAll && isChosen && 'border-primary',
              amongAll && !isChosen && 'opacity-50',
            )}
          >
            <span
              className="block h-5 w-5 rounded-full border border-border/40"
              // The designer's own colour, not one of the theme's.
              style={{ backgroundColor: colour }}
              aria-hidden
            />
            <span className="text-xs capitalize text-muted-foreground">
              {amongAll && isChosen && <span className="sr-only">Selected: </span>}
              {colour}
            </span>
          </span>
        );
      })}
    </span>
  );
}

const SAID_AS_YES = new Set(['true', '1', 'yes', 'y', 'on']);

/** A yes or a no, in the designer's words (`list:boolean.true`), as an icon, a badge or text. */
export function YesNoLook({ raw, attrs }: LookProps) {
  const isYes = SAID_AS_YES.has(raw.trim().toLowerCase());
  const words = isYes ? attrs['list:boolean.true'] || 'Yes' : attrs['list:boolean.false'] || 'No';
  const style = attrs['list:boolean.style'] ?? 'icon';

  if (style === 'text') return <span className="text-sm text-foreground">{words}</span>;
  if (style === 'badge') {
    return (
      <span
        className={cn(
          'inline-flex h-[22px] items-center rounded-full px-2.5 text-xs font-semibold',
          isYes ? SOFT_TONES.success : SOFT_TONES.muted,
        )}
      >
        {words}
      </span>
    );
  }
  const Icon = isYes ? CheckCircle2 : XCircle;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-sm',
        isYes ? 'font-medium text-success' : 'text-muted-foreground',
      )}
    >
      <Icon className="h-4 w-4" aria-hidden />
      {words}
    </span>
  );
}

const MOST_STARS = 10;

export function RatingLook({ raw, attrs }: LookProps) {
  const asked = numberOf(attrs['list:rating.max']) ?? numberOf(attrs['ui:max']) ?? 5;
  const outOf = Math.max(1, Math.min(MOST_STARS, asked));
  const stars = Math.max(0, Math.min(outOf, Math.round(Number(raw) || 0)));

  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${stars} out of ${outOf}`}>
      {Array.from({ length: outOf }, (_, index) => (
        <Star
          key={index}
          aria-hidden
          className={cn(
            'h-4 w-4',
            index < stars ? 'fill-warning text-warning' : 'text-muted-foreground/30',
          )}
        />
      ))}
      <span className="ml-1 text-sm tabular-nums text-muted-foreground" aria-hidden>
        {stars}/{outOf}
      </span>
    </span>
  );
}

export function ProgressLook({ raw, attrs, label }: LookProps) {
  const full = numberOf(attrs['list:progress.max']) || 100;
  const amount = Number(raw);
  const isNumber = Number.isFinite(amount);
  const percent = isNumber ? Math.max(0, Math.min(100, (amount / full) * 100)) : 0;
  const beside = attrs['list:progress.label'] ?? 'percent';

  return (
    <span className="flex min-w-[8rem] items-center gap-2">
      <span
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={full}
        aria-valuenow={isNumber ? amount : 0}
        aria-label={label}
        className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
      >
        <span className="block h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </span>
      {beside !== 'none' && (
        <span className="text-xs tabular-nums text-muted-foreground">
          {beside === 'value' ? `${raw} / ${full}` : `${Math.round(percent)}%`}
        </span>
      )}
    </span>
  );
}
