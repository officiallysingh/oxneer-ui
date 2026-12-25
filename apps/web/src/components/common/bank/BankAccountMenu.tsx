'use client';

import type { BankAccount } from '@oxneer/api';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@oxneer/ui';
import { FileImage, Loader2, MoreVertical, Pencil, Star, Trash2 } from 'lucide-react';

import { accountLabel } from './bank-utils';

interface BankAccountMenuProps {
  account: BankAccount;
  /** An action of this account is on its way. */
  busy: boolean;
  /** An action of any account is on its way: this menu waits for it. */
  disabled?: boolean;
  onMakePrimary: () => void;
  onEdit: () => void;
  onSeeCheque: () => void;
  onRemove: () => void;
}

/** What a person can do with one of their accounts. */
export function BankAccountMenu({
  account,
  busy,
  disabled = busy,
  onMakePrimary,
  onEdit,
  onSeeCheque,
  onRemove,
}: BankAccountMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          disabled={disabled}
          aria-label={`Actions for ${accountLabel(account)}`}
        >
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : <MoreVertical aria-hidden />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {!account.primary && (
          <DropdownMenuItem onSelect={onMakePrimary}>
            <Star className="mr-2 h-4 w-4" aria-hidden />
            Make primary
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil className="mr-2 h-4 w-4" aria-hidden />
          Edit details
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onSeeCheque}>
          <FileImage className="mr-2 h-4 w-4" aria-hidden />
          View cheque
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={onRemove}
          className="text-destructive focus:bg-destructive/10 focus:text-destructive"
        >
          <Trash2 className="mr-2 h-4 w-4" aria-hidden />
          Remove account…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
