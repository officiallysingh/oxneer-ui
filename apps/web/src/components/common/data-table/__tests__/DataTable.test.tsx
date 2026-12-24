import { useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DataTable } from '../DataTable';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

interface Person {
  id: string;
  name: string;
}

const PEOPLE: Person[] = [{ id: 'asha', name: 'Asha' }];

/** Something a cell holds for itself, as an open menu does. */
function Opener({ label }: { label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button type="button" aria-expanded={open} onClick={() => setOpen(true)}>
      {label}
    </button>
  );
}

/** Built on every render, as a page does that passes its handlers to its columns. */
function buildColumns(): ColumnDef<Person>[] {
  return [
    {
      id: 'name',
      header: () => <Opener label="Sort options" />,
      cell: ({ row }) => <Opener label={`Actions for ${row.original.name}`} />,
    },
  ];
}

/** A page whose list is read again: the same rows arrive, and the page draws itself anew. */
function Page() {
  const [timesRead, setTimesRead] = useState(1);
  return (
    <>
      <button type="button" onClick={() => setTimesRead(timesRead + 1)}>
        Read again
      </button>
      <p>Read {timesRead} times</p>
      <DataTable data={PEOPLE} columns={buildColumns()} hideSearch getRowId={(row) => row.id} />
    </>
  );
}

describe('DataTable', () => {
  it('keeps what a cell holds when the page draws itself again with newly built columns', async () => {
    const user = userEvent.setup();
    render(<Page />);
    const opener = screen.getByRole('button', { name: 'Actions for Asha' });
    await user.click(opener);
    expect(opener).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByRole('button', { name: 'Read again' }));

    expect(screen.getByText('Read 2 times')).toBeInTheDocument();
    expect(opener).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Actions for Asha' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('keeps what a header holds, too', async () => {
    const user = userEvent.setup();
    render(<Page />);
    const opener = screen.getByRole('button', { name: 'Sort options' });
    await user.click(opener);

    await user.click(screen.getByRole('button', { name: 'Read again' }));

    expect(opener).toBeInTheDocument();
    expect(opener).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows a header and a cell given as plain text', () => {
    const columns: ColumnDef<Person>[] = [{ id: 'name', header: 'Name', cell: 'A person' }];

    render(<DataTable data={PEOPLE} columns={columns} hideSearch />);

    expect(screen.getByRole('columnheader', { name: 'Name' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'A person' })).toBeInTheDocument();
  });
});
