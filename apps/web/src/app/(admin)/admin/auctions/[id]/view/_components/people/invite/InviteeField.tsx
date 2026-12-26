'use client';

import { X } from 'lucide-react';
import type { UserToInvite } from '@oxneer/api';
import { Button, Label } from '@oxneer/ui';

import Tip from '@/components/common/admin/Tip';

import { PersonLine } from '../../../../../_components/wizard/basics/PersonLine';
import { ListNotRead } from '../../../../../_components/wizard/ui/ListNotRead';
import { SearchPicker } from '../../../../../_components/wizard/ui/SearchPicker';
import { useUsersToInvite } from '../../../_hooks/useUsersToInvite';
import { emailTyped, searchPhrasesOf, type InviteForm } from '../../../_lib/invite';

const FIELD_ID = 'invitee';
const LABEL_ID = 'invitee-label';

interface InviteeFieldProps {
  form: InviteForm;
  onChange: (patch: Partial<InviteForm>) => void;
  /** Why the backend refused whom the form named. */
  error?: string;
  disabled?: boolean;
}

/**
 * Whom to invite: one field that searches the users as the person types, to pick one, and takes
 * the email of someone it does not find. A picked user stands in place of the field.
 */
export function InviteeField({ form, onChange, error, disabled }: InviteeFieldProps) {
  return (
    <div className="space-y-1.5">
      {/* A picked user stands in place of the field: then the label names that group. */}
      <Label
        id={LABEL_ID}
        htmlFor={form.picked ? undefined : FIELD_ID}
        className={error ? 'text-destructive' : undefined}
      >
        Whom to invite
      </Label>
      {form.picked ? (
        <PickedUser user={form.picked} onClear={() => onChange({ picked: null, typed: '' })} />
      ) : (
        <UserSearch form={form} onChange={onChange} invalid={Boolean(error)} disabled={disabled} />
      )}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : (
        <InviteeHint form={form} />
      )}
    </div>
  );
}

function InviteeHint({ form }: { form: InviteForm }) {
  if (form.picked) return null;
  const email = emailTyped(form);

  return (
    <p className="text-xs text-muted-foreground">
      {email
        ? `${email} is invited as it is written. If nobody has an account with it, the person registers with this address and the invitation is theirs.`
        : 'Search by name, username, email or mobile number and pick a user, or type the whole email of someone who has no account.'}
    </p>
  );
}

function PickedUser({ user, onClear }: { user: UserToInvite; onClear: () => void }) {
  return (
    <div
      role="group"
      aria-labelledby={LABEL_ID}
      data-slot="picked-invitee"
      className="flex items-center gap-3 rounded-md border border-border px-3 py-2"
    >
      <PersonLine person={user} />
      <Tip label="Choose someone else">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          aria-label="Choose someone else"
          onClick={onClear}
        >
          <X className="h-4 w-4" aria-hidden />
        </Button>
      </Tip>
    </div>
  );
}

interface UserSearchProps {
  form: InviteForm;
  onChange: (patch: Partial<InviteForm>) => void;
  invalid: boolean;
  disabled?: boolean;
}

function UserSearch({ form, onChange, invalid, disabled }: UserSearchProps) {
  const search = useUsersToInvite(form.typed);
  const looked = form.typed.trim();
  const isSearched = searchPhrasesOf(form.typed).length > 0;

  const notice = search.problem ? (
    <ListNotRead what="The users" onReadAgain={search.searchAgain} />
  ) : search.users.length > 0 || search.isSearching ? null : isSearched ? (
    emailTyped(form) ? (
      `No user has “${looked}”. You can invite this address all the same.`
    ) : (
      `No user matches “${looked}”. To invite someone without an account, type their whole email.`
    )
  ) : (
    'Type at least two characters to search the users.'
  );

  return (
    <SearchPicker
      id={FIELD_ID}
      listLabel="Users who match"
      placeholder="Name, username, email or mobile number"
      disabled={disabled}
      invalid={invalid}
      typed={form.typed}
      onTyped={(typed) => onChange({ typed })}
      options={search.users}
      keyOf={(user) => user.username}
      isPicked={() => false}
      onPick={(user) => onChange({ picked: user, mobileNo: '' })}
      renderOption={(user) => <PersonLine person={user} />}
      pickWord="Pick"
      pickedWord="Picked"
      isSearching={search.isSearching}
      notice={notice}
      closeOnPick
    />
  );
}
