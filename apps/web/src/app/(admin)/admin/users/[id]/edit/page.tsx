'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';

import { ProblemState } from '@/components/common/admin/ProblemState';

import { UsersBreadcrumb } from '../../_components/UsersBreadcrumb';
import { UserIdentity } from '../../_components/UserIdentity';
import { UserStatusBadge } from '../../_components/UserStatusBadge';
import { UserEditForm } from '../../_components/user-form/UserEditForm';
import { UserFormSkeleton } from '../../_components/user-form/UserFormSkeleton';
import { userQueries } from '../../_hooks/userQueries';
import { fullName } from '../../_lib/user-display';

const BACK_TO_USERS = { href: '/admin/users', label: 'Back to users' };

export default function EditUserPage() {
  const { id } = useParams<{ id: string }>();
  const read = useQuery(userQueries.detail(id));

  // The form stays once it is there: a later read that fails must not take away what was typed.
  if (!read.data) {
    if (read.isError) {
      return (
        <ProblemState
          problem={read.error}
          what="user"
          onRetry={() => void read.refetch()}
          back={BACK_TO_USERS}
        />
      );
    }
    return <UserFormSkeleton />;
  }

  const user = read.data.data;
  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-5">
      <header className="flex flex-col gap-4">
        <UsersBreadcrumb current={fullName(user)} />
        <UserIdentity
          user={user}
          size="xl"
          as="h1"
          meta={
            <>
              <UserStatusBadge user={user} />
              <span className="text-[13px] text-muted-foreground">ID {user.id}</span>
            </>
          }
        />
      </header>
      <UserEditForm key={id} id={id} opened={read.data} />
    </div>
  );
}
