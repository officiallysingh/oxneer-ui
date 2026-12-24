'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  CloudOff,
  FileQuestion,
  Lock,
  RefreshCw,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { isApiProblem, type ApiProblem } from '@oxneer/api';
import { Button } from '@oxneer/ui';

import { ListEmptyState } from './ListEmptyState';
import { NoAccess } from './NoAccess';

interface ProblemStateProps {
  /** Why the read failed: the query's `error`. */
  problem: unknown;
  /** What was being read, in the singular and without an article: "user", "auction". */
  what: string;
  /** Reads again. Offered where trying again can help: not for "not found" or "no access". */
  onRetry?: () => void;
  /** Where to go instead, usually the list: `{ href: '/admin/users', label: 'Back to users' }`. */
  back?: { href: string; label: string };
}

interface ProblemText {
  icon: LucideIcon;
  title: string;
  hint: string;
  /** Whether reading again can give another answer. */
  retryCanHelp: boolean;
}

/** What to tell the person, by the status of the backend's answer. Its `detail` is shown, never parsed. */
function textOf(problem: ApiProblem, what: string): ProblemText {
  if (problem.is('network-error')) {
    return {
      icon: CloudOff,
      title: 'The server could not be reached',
      hint: 'Check your connection and try again.',
      retryCanHelp: true,
    };
  }
  if (problem.status === 404) {
    return {
      icon: FileQuestion,
      title: `This ${what} was not found`,
      hint: 'It may have been deleted, or the link is not right.',
      retryCanHelp: false,
    };
  }
  if (problem.status === 403) {
    // A 403 with a code of the backend's own: the person has the permission, but who they are
    // forbids this. The backend says why.
    return {
      icon: Lock,
      title: `You can’t open this ${what}`,
      hint: problem.detail,
      retryCanHelp: false,
    };
  }
  if (problem.status === 503) {
    return {
      icon: CloudOff,
      title: 'The service is not reachable right now',
      hint: 'Try again in a moment.',
      retryCanHelp: true,
    };
  }
  if (problem.status >= 500) {
    return {
      icon: TriangleAlert,
      title: 'Something went wrong on our side',
      hint: `Try again. If it happens again, tell support the code “${problem.code}”.`,
      retryCanHelp: true,
    };
  }
  return {
    icon: TriangleAlert,
    title: `This ${what} could not be loaded`,
    hint: problem.detail,
    retryCanHelp: true,
  };
}

/** A failure that is no answer of the backend: a fault in the page itself. */
function textOfFault(what: string): ProblemText {
  return {
    icon: TriangleAlert,
    title: `This ${what} could not be shown`,
    hint: 'Something went wrong in the page. Try again.',
    retryCanHelp: true,
  };
}

/**
 * Shown in place of a page's content when its read failed: not found, no access, no connection,
 * or a refusal with the backend's own words. A list's failed read uses it too.
 */
export function ProblemState({ problem, what, onRetry, back }: ProblemStateProps) {
  const backLink: ReactNode = back && (
    <Button asChild variant="outline">
      <Link href={back.href}>{back.label}</Link>
    </Button>
  );

  if (isApiProblem(problem) && problem.is('authorization-denied-exception')) {
    return <NoAccess what={`this ${what}`} action={backLink} />;
  }

  const text = isApiProblem(problem) ? textOf(problem, what) : textOfFault(what);
  const retry = text.retryCanHelp && onRetry && (
    <Button variant="outline" onClick={onRetry}>
      <RefreshCw aria-hidden />
      Try again
    </Button>
  );

  return (
    <div data-slot="problem-state" role="alert">
      <ListEmptyState
        icon={text.icon}
        title={text.title}
        hint={text.hint}
        action={
          (retry || backLink) && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {retry}
              {backLink}
            </div>
          )
        }
      />
    </div>
  );
}
