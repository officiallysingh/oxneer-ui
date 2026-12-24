'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';
import { ProblemState } from '@/components/common/admin/ProblemState';
import { PageLoading } from '@/components/common/admin/SectionCard';
import { useSession } from '@/hooks/useSession';
import { P } from '@/lib/permissions';
import { POLL } from '@/lib/polling';
import { useBankAccounts } from '@/components/common/bank';
import { DeleteUserDialog } from '../../_components/DeleteUserDialog';
import type { UserRowHandlers } from '../../_components/UserActionsMenu';
import { UserBankAccountList } from '../../_components/UserBankAccounts';
import {
  AccessDetailItems,
  ContactDetailItems,
  DetailGrid,
  DetailItem,
} from '../../_components/UserDetailParts';
import { TabCount } from '@/components/common/admin/TabCount';
import { UsersBreadcrumb } from '../../_components/UsersBreadcrumb';
import { AccountHealthPanel } from '../../_components/user-profile/AccountHealthPanel';
import { ProfileCard } from '../../_components/user-profile/ProfileCard';
import { UserProfileHeader } from '../../_components/user-profile/UserProfileHeader';
import { useUserActions } from '../../_hooks/useUserActions';
import { userQueries } from '../../_hooks/userQueries';
import { isOffered, userActions } from '../../_lib/user-actions';
import { fullName } from '../../_lib/user-display';

const USERS_PATH = '/admin/users';
const BACK_TO_USERS = { href: USERS_PATH, label: 'Back to users' };

export default function UserViewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  // Other people change a user: the page shows it without a reload.
  const read = useQuery({ ...userQueries.detail(id), refetchInterval: POLL.adminList });
  const user = read.data?.data ?? null;
  const [confirmDelete, setConfirmDelete] = useState(false);

  const actions = useUserActions();
  const { viewer } = useSession();
  // A user's bank accounts have a permission of their own: without it they are not asked for.
  const mayReadBank = viewer.can(P.userBankDetails.read);
  const bank = useBankAccounts(mayReadBank && user?.username ? { username: user.username } : null);

  if (!user) {
    if (!read.isError) return <PageLoading message="Loading user..." />;
    return (
      <ProblemState
        problem={read.error}
        what="user"
        onRetry={() => void read.refetch()}
        back={BACK_TO_USERS}
      />
    );
  }

  const editPath = `${USERS_PATH}/${user.id}/edit`;
  const handlers: Omit<UserRowHandlers, 'onView'> = {
    onEdit: () => router.push(editPath),
    onManageAccess: () => router.push(`${editPath}#access`),
    onResetPassword: actions.resetPassword,
    onToggleEnabled: (u) => actions.setEnabled([u], !u.enabled),
    onUnlock: actions.unlock,
    onDelete: () => setConfirmDelete(true),
    busyIds: actions.busyIds,
  };
  const states = userActions(user, viewer);
  const mayEdit = isOffered(states, 'edit');
  const mayManageAccess = isOffered(states, 'manageAccess');
  const accessCount = (user.roles?.length ?? 0) + (user.permissions?.length ?? 0);
  const bankCount = bank.isLoading ? undefined : bank.accounts.length;

  const profileCard = (
    <ProfileCard
      title="Profile & contact"
      action={mayEdit ? { label: 'Edit', href: editPath } : undefined}
    >
      <DetailGrid labelWidth={160}>
        <DetailItem label="Full name">
          <span className="font-medium">{fullName(user)}</span>
        </DetailItem>
        <DetailItem label="Username">@{user.username ?? '—'}</DetailItem>
        <ContactDetailItems user={user} />
      </DetailGrid>
    </ProfileCard>
  );
  const accessCard = (
    <ProfileCard
      title="Access"
      action={mayManageAccess ? { label: 'Manage access', href: `${editPath}#access` } : undefined}
    >
      <DetailGrid labelWidth={160}>
        <AccessDetailItems user={user} />
      </DetailGrid>
    </ProfileCard>
  );
  const bankCard = (
    <ProfileCard title="Bank accounts">
      <UserBankAccountList accounts={bank.accounts} isLoading={bank.isLoading} error={bank.error} />
    </ProfileCard>
  );

  return (
    <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-5">
      <UsersBreadcrumb current={fullName(user)} />
      <UserProfileHeader user={user} handlers={handlers} />

      <Tabs defaultValue="overview" className="flex flex-col gap-5">
        <TabsList className="h-10 self-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="access" className="group gap-2">
            Access <TabCount n={accessCount} />
          </TabsTrigger>
          {mayReadBank && (
            <TabsTrigger value="bank" className="group gap-2">
              Bank accounts <TabCount n={bankCount} />
            </TabsTrigger>
          )}
        </TabsList>

        <div className="flex flex-wrap items-start gap-5">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col">
            <TabsContent value="overview" className="mt-0 flex flex-col gap-5">
              {profileCard}
              {accessCard}
              {mayReadBank && bankCard}
            </TabsContent>
            <TabsContent value="access" className="mt-0">
              {accessCard}
            </TabsContent>
            {mayReadBank && (
              <TabsContent value="bank" className="mt-0">
                {bankCard}
              </TabsContent>
            )}
          </div>
          <AccountHealthPanel user={user} />
        </div>
      </Tabs>

      <DeleteUserDialog
        user={confirmDelete ? user : null}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async (u) => {
          const deleted = await actions.deleteUser(u);
          if (deleted) router.push(USERS_PATH);
          return deleted;
        }}
      />
    </div>
  );
}
