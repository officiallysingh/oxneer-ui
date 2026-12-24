'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { updateUser, type User, type Versioned } from '@oxneer/api';
import { Button } from '@oxneer/ui';
import { useQuery } from '@tanstack/react-query';

import { ChangedElsewhereNotice } from '@/components/common/admin/ChangedElsewhereNotice';
import { ConflictDialog } from '@/components/common/admin/ConflictDialog';
import { FormErrorSummary } from '@/components/common/admin/FormErrorSummary';
import { SaveButton } from '@/components/common/admin/SaveButton';
import { StickyActionBar } from '@/components/common/admin/StickyActionBar';
import { useSession } from '@/hooks/useSession';
import { useVersionedEdit } from '@/hooks/useVersionedEdit';
import { api } from '@/lib/api';
import { P } from '@/lib/permissions';

import { useUserActions } from '../../_hooks/useUserActions';
import { namingWhatIsTaken } from '../../_hooks/userDuplicates';
import { userQueries } from '../../_hooks/userQueries';
import { isOffered, stateOf, userActions } from '../../_lib/user-actions';
import { fullName } from '../../_lib/user-display';
import { orderedErrors, userChange, userChangeRules, userToFormValues } from '../../_lib/user-form';
import { DeleteUserDialog } from '../DeleteUserDialog';
import { AccessSection } from './AccessSection';
import { ContactSection } from './ContactSection';
import { DangerZoneSection } from './DangerZoneSection';
import { ProfileSection } from './ProfileSection';
import { EditSecuritySection } from './SecuritySection';
import { UserFormStatus } from './UserFormStatus';

interface UserEditFormProps {
  id: string;
  /** The user as the page read it. The form is filled from it once. */
  opened: Versioned<User>;
}

const USERS_PATH = '/admin/users';

/** The form that changes a user. It sends only what was changed, with the version it holds. */
export function UserEditForm({ id, opened }: UserEditFormProps) {
  const router = useRouter();
  const { viewer } = useSession();
  const edit = useVersionedEdit({
    opened,
    latest: userQueries.detail(id),
    toValues: userToFormValues,
    schema: userChangeRules,
    save: async (values, changed, ifMatch) => {
      const change = userChange(values, changed);
      try {
        return await updateUser(api, id, change, ifMatch);
      } catch (refusal) {
        throw await namingWhatIsTaken(refusal, change);
      }
    },
    invalidates: userQueries.all,
    saved: 'User saved',
  });
  // What the form does not edit (the saved picture, the name in a sentence) is shown as it is now.
  const user = useQuery(userQueries.detail(id)).data?.data ?? opened.data;
  const actions = useUserActions();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const states = userActions(user, viewer);

  // The reset changes the user too, so the form takes the new version afterwards.
  const resetPassword = () => edit.actBeside(() => actions.resetPassword(user));

  // "Manage access" links land on /edit#access.
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView({ block: 'start' });
  }, []);

  const { form } = edit;
  const { errors, isSubmitted } = form.formState;
  const mayChangeDetails = viewer.can(P.users.updateBasic);
  const mayGiveAccess = isOffered(states, 'manageAccess');
  const deletion = stateOf(states, 'delete');

  return (
    <form noValidate onSubmit={edit.submit} className="flex flex-col gap-5">
      {edit.changedElsewhere && !edit.conflict && (
        <ChangedElsewhereNotice
          what="user"
          onReload={edit.reload}
          onReloadKeepingMine={edit.isDirty ? edit.reloadKeepingTyped : undefined}
        />
      )}
      <FormErrorSummary
        errors={isSubmitted ? orderedErrors(errors) : []}
        action="to save your changes"
      />

      <ProfileSection
        form={form}
        mode="edit"
        savedPictureAddress={user.profilePictureUrl}
        disabled={!mayChangeDetails}
      />
      <ContactSection form={form} mode="edit" name={fullName(user)} disabled={!mayChangeDetails} />
      {mayGiveAccess && <AccessSection form={form} />}
      <EditSecuritySection
        form={form}
        onResetPassword={() => void resetPassword()}
        resetting={edit.isActingBeside}
      />
      {deletion && (
        <DangerZoneSection
          onDelete={() => setConfirmDelete(true)}
          disabledReason={deletion.enabled ? undefined : deletion.reason}
        />
      )}

      <StickyActionBar
        status={
          <UserFormStatus control={form.control} whenUnchanged="No unsaved changes" namesChanges />
        }
      >
        <Button
          type="button"
          variant="ghost"
          onClick={edit.discard}
          disabled={edit.isSaving || !edit.isDirty}
        >
          Discard
        </Button>
        <SaveButton
          saving={edit.isSaving}
          label="Save changes"
          disabled={!edit.isDirty || edit.isActingBeside}
        />
      </StickyActionBar>

      <ConflictDialog
        open={edit.conflict}
        what="user"
        onReloadKeepingMine={edit.reloadKeepingTyped}
        onDiscardMine={edit.reload}
      />
      <DeleteUserDialog
        user={confirmDelete ? user : null}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async (toDelete) => {
          const deleted = await actions.deleteUser(toDelete);
          if (deleted) router.push(USERS_PATH);
          return deleted;
        }}
      />
    </form>
  );
}
