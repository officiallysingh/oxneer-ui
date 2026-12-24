import { cn } from '@oxneer/ui';
import { AlertCircle, Info } from 'lucide-react';
import type { ReactNode } from 'react';

interface AuthNoticeProps {
  /** `error`: something was refused and is read out at once. `info`: what happened, or what to do next. */
  tone: 'info' | 'error';
  children: ReactNode;
}

/** A sentence above a form of the sign-in screens: a refusal, or what the person should know. */
export function AuthNotice({ tone, children }: AuthNoticeProps) {
  const isError = tone === 'error';
  const Icon = isError ? AlertCircle : Info;

  return (
    <div
      data-slot="auth-notice"
      role={isError ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm',
        isError
          ? 'border-destructive/30 bg-destructive/10 text-destructive'
          : 'border-info/30 bg-info/10 text-foreground',
      )}
    >
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', !isError && 'text-info')} aria-hidden />
      <span>{children}</span>
    </div>
  );
}
