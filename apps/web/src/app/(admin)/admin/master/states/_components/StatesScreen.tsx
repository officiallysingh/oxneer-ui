'use client';

import { useState } from 'react';
import { MapPin } from 'lucide-react';

import PageHeader from '@/components/common/admin/PageHeader';
import { QuickSearchInput } from '@/components/common/admin/QuickSearchInput';

import {
  ListHeaderActions,
  RecordList,
  ListBody,
  RecordsEmptyState,
} from '../../_components/ListParts';
import { StateBranch } from '../../_locations/_components/StateBranch';
import { useLocationScreen } from '../../_locations/_context';
import { useStatesList } from '../../_locations/_hooks/useStatesList';
import { countOf, searchedStates } from '../../_locations/_lib/location-rows';

const ABOUT = 'States and union territories, with their cities and areas';

/** Every state, each opening onto its cities, and a city onto its areas. */
export function StatesScreen() {
  const list = useStatesList();
  const { actions, stateForm } = useLocationScreen();
  const [query, setQuery] = useState('');

  const shown = searchedStates(list.states, query);
  const add = actions.mayAdd
    ? { label: 'Add state', onClick: () => stateForm.open({ kind: 'new' }) }
    : null;

  return (
    <div className="space-y-4">
      <PageHeader
        title="States"
        description={
          list.isLoading ? ABOUT : `${ABOUT} · ${countOf(list.states.length, 'state', 'states')}`
        }
        actions={
          <ListHeaderActions onRefresh={list.refresh} isReading={list.isReading} add={add} />
        }
      />

      <QuickSearchInput
        value={query}
        onChange={setQuery}
        placeholder="Search states by name or code"
        ariaLabel="Search states"
        shortcutKey="/"
        className="max-w-[520px]"
      />

      <ListBody list={list} what="list of states">
        {shown.length === 0 ? (
          <RecordsEmptyState
            icon={MapPin}
            noun="states"
            hint="An address is picked from states, their cities and the cities' areas."
            searched={query.trim()}
            searchLooksAt="the name and the code of a state"
            onClearSearch={() => setQuery('')}
            add={add}
          />
        ) : (
          <RecordList label="States">
            {shown.map((state) => (
              <StateBranch key={state.id} state={state} />
            ))}
          </RecordList>
        )}
      </ListBody>
    </div>
  );
}
