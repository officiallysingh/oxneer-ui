'use client';

import type { ReactNode } from 'react';
import {
  Battery,
  Calendar,
  Camera,
  Car,
  Cpu,
  FileText,
  HardDrive,
  Home,
  Image as ImageIcon,
  Info,
  MapPin,
  Monitor,
  Package,
  Palette,
  Ruler,
  Settings,
  Shield,
  Smartphone,
  Star,
  Tag,
  Truck,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { PropertyDefinition } from '@oxneer/api';

import { shapeOf, type ValueDefinition } from '@/lib/attributes/definition';
import { resolveAttrs } from '@/lib/attributes/protocol';
import type { AttrTone } from '@/lib/attributes/values';

/** What the view of one value gets, whatever its shape. */
export interface AttrValueProps {
  definition: ValueDefinition;
  /** The property's label, or its list's for an entry: the words a picture or a bar is named by. */
  label: string;
  value: unknown;
}

/** The view of a value with the attributes the page reads for it (`listAttrsOf`). */
export interface AttrValueViewProps extends AttrValueProps {
  attrs: Readonly<Record<string, string>>;
}

/** The attributes a page that shows the value reads: the `list:` keys and those of both surfaces. */
export function listAttrsOf(definition: ValueDefinition): Record<string, string> {
  return resolveAttrs(definition.attributes ?? undefined, 'list', shapeOf(definition));
}

export function isHidden(definition: ValueDefinition): boolean {
  return listAttrsOf(definition)['list:hidden'] === 'true';
}

/** The label to show beside the value, or null where the designer hid it (`list:hide-label`). */
export function shownLabelOf(property: PropertyDefinition): string | null {
  return listAttrsOf(property)['list:hide-label'] === 'true' ? null : property.label;
}

export function Empty({ text }: { text?: string }) {
  return <span className="text-sm text-muted-foreground">{text || '—'}</span>;
}

/** The value between its `list:prefix` and its `list:suffix`. */
export function Affixed({
  attrs,
  children,
}: {
  attrs: Readonly<Record<string, string>>;
  children: ReactNode;
}) {
  const prefix = attrs['list:prefix'];
  const suffix = attrs['list:suffix'];
  if (!prefix && !suffix) return children;
  return (
    <span className="inline-flex items-baseline gap-0.5">
      {prefix && <span className="text-muted-foreground">{prefix}</span>}
      {children}
      {suffix && <span className="text-muted-foreground">{suffix}</span>}
    </span>
  );
}

/** The dot between the parts of a value written in one line. */
export function Separator() {
  return (
    <span className="text-muted-foreground" aria-hidden>
      ·
    </span>
  );
}

/** The icons a designer can name: for a group's heading (`list:composite.icon`) and `list:display=icon`. */
export const NAMED_ICONS: Record<string, LucideIcon> = {
  info: Info,
  monitor: Monitor,
  smartphone: Smartphone,
  camera: Camera,
  battery: Battery,
  cpu: Cpu,
  'hard-drive': HardDrive,
  wifi: Wifi,
  ruler: Ruler,
  package: Package,
  truck: Truck,
  shield: Shield,
  zap: Zap,
  palette: Palette,
  settings: Settings,
  tag: Tag,
  calendar: Calendar,
  'map-pin': MapPin,
  'file-text': FileText,
  image: ImageIcon,
  car: Car,
  home: Home,
  star: Star,
  wrench: Wrench,
};

export const SOFT_TONES: Record<AttrTone, string> = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/15 text-warning',
  danger: 'bg-destructive/10 text-destructive',
  info: 'bg-info/10 text-info',
  muted: 'bg-muted text-muted-foreground',
};

export const SOLID_TONES: Record<AttrTone, string> = {
  primary: 'bg-primary text-primary-foreground',
  success: 'bg-success text-success-foreground',
  warning: 'bg-warning text-warning-foreground',
  danger: 'bg-destructive text-destructive-foreground',
  info: 'bg-info text-info-foreground',
  muted: 'bg-secondary text-secondary-foreground',
};

export const OUTLINE_TONES: Record<AttrTone, string> = {
  primary: 'border-primary/50 text-primary',
  success: 'border-success/50 text-success',
  warning: 'border-warning/50 text-warning',
  danger: 'border-destructive/50 text-destructive',
  info: 'border-info/50 text-info',
  muted: 'border-border text-muted-foreground',
};
