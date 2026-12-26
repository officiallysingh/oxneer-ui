'use client';

import { useState } from 'react';
import type { Bank } from '@oxneer/api';
import { Landmark } from 'lucide-react';

import PageHeader from '@/components/common/admin/PageHeader';
import { QuickSearchInput } from '@/components/common/admin/QuickSearchInput';
import { TypeToConfirmDialog } from '@/components/common/admin/TypeToConfirmDialog';

import {
  ListBody,
  ListHeaderActions,
  RecordList,
  RecordsEmptyState,
} from '../_components/ListParts';
import { useDialogTarget } from '../_hooks/useDialogTarget';
import { BankFormDialog } from './_components/BankFormDialog';
import { BankLine } from './_components/BankLine';
import { useBankActionStates } from './_hooks/useBankActionStates';
import { useBankDeletion } from './_hooks/useBankDeletion';
import { useBanksList } from './_hooks/useBanksList';
import { deleteWarning } from './_lib/bank-actions';
import { searchedBanks, type BankTarget } from './_lib/bank-form';

const ABOUT = 'The banks a bank account can be at';

export default function BanksPage() {
  const list = useBanksList();
  const actions = useBankActionStates();
  const deleteBank = useBankDeletion();
  const form = useDialogTarget<BankTarget>();
  const deleting = useDialogTarget<Bank>();
  const [query, setQuery] = useState('');

  const shown = searchedBanks(list.banks, query);
  const add = actions.mayAdd
    ? { label: 'Add bank', onClick: () => form.open({ kind: 'new' }) }
    : null;
  const count = `${list.banks.length} ${list.banks.length === 1 ? 'bank' : 'banks'}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Banks"
        description={list.isLoading ? ABOUT : `${ABOUT} · ${count}`}
        actions={
          <ListHeaderActions onRefresh={list.refresh} isReading={list.isReading} add={add} />
        }
      />

      <QuickSearchInput
        value={query}
        onChange={setQuery}
        placeholder="Search banks by name or IFSC prefix"
        ariaLabel="Search banks"
        shortcutKey="/"
        className="max-w-[520px]"
      />

      <ListBody list={list} what="list of banks">
        {shown.length === 0 ? (
          <RecordsEmptyState
            icon={Landmark}
            noun="banks"
            hint="A person picks the bank of a bank account from this list."
            searched={query.trim()}
            searchLooksAt="the name and the IFSC prefix of a bank"
            onClearSearch={() => setQuery('')}
            add={add}
          />
        ) : (
          <RecordList label="Banks">
            {shown.map((bank) => (
              <BankLine
                key={bank.id}
                bank={bank}
                actions={actions}
                onEdit={() => form.open({ kind: 'saved', saved: bank })}
                onDelete={() => deleting.open(bank)}
              />
            ))}
          </RecordList>
        )}
      </ListBody>

      <BankFormDialog dialog={form} banks={list.banks} />

      <TypeToConfirmDialog
        open={deleting.isOpen}
        title={deleting.target ? `Delete ${deleting.target.name}?` : ''}
        description={deleting.target ? deleteWarning(deleting.target) : ''}
        confirmText={deleting.target?.name ?? ''}
        confirmLabel="Delete bank"
        onCancel={deleting.close}
        onConfirm={() => (deleting.target ? deleteBank(deleting.target) : Promise.resolve(false))}
      />
    </div>
  );
}
