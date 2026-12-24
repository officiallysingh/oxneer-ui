'use client';

import { Can } from '@/components/common/admin/Can';
import { NoAccess } from '@/components/common/admin/NoAccess';
import { P } from '@/lib/permissions';

import { UsersBreadcrumb } from '../_components/UsersBreadcrumb';
import { UserCreateForm } from '../_components/user-form/UserCreateForm';

export default function NewUserPage() {
  return (
    <Can permission={P.users.create} fallback={<NoAccess />}>
      <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-5">
        <header className="flex flex-col gap-2.5">
          <UsersBreadcrumb current="Add user" />
          <div>
            <h1 className="font-display text-[28px] font-semibold text-foreground">Add user</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Fields marked <span className="text-destructive">*</span> are required. Everything
              else can be set later.
            </p>
          </div>
        </header>
        <UserCreateForm />
      </div>
    </Can>
  );
}
