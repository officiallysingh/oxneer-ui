import { Button } from '@oxneer/ui';
import { FormSection } from '@/components/common/admin/FormSection';
import { SettingRow } from '@/components/common/admin/SettingRow';

interface DangerZoneSectionProps {
  onDelete: () => void;
  /** Why this user cannot be deleted by the viewer: their own account. */
  disabledReason?: string;
}

export function DangerZoneSection({ onDelete, disabledReason }: DangerZoneSectionProps) {
  return (
    <FormSection
      title="Danger zone"
      description="Cannot be undone. Disabling the account is usually enough."
      tone="danger"
      dense
    >
      <SettingRow
        label="Delete this user"
        description={
          disabledReason ??
          'The user can no longer sign in, and the username can never be used again.'
        }
        disabled={!!disabledReason}
        control={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDelete}
            disabled={!!disabledReason}
            className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            Delete user…
          </Button>
        }
      />
    </FormSection>
  );
}
