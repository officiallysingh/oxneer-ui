'use client';

import type { ColumnDef } from '@tanstack/react-table';
import type { Participant, Step } from '@oxneer/api';

import { InvitationStatus } from './InvitationStatus';
import { ParticipantContact } from './ParticipantContact';
import { ParticipantIdentity } from './ParticipantIdentity';
import { OfferEligibility, StepsProgress } from './ParticipantProgress';

/**
 * The columns of the participants list. The id of the one column the backend sorts by is the
 * name of its sort property (see `_lib/people-list.ts`).
 */
export function buildPeopleColumns(steps: readonly Step[] | undefined): ColumnDef<Participant>[] {
  return [
    {
      id: 'name',
      accessorFn: (participant) => participant.name,
      header: 'Participant',
      size: 280,
      enableSorting: true,
      cell: ({ row }) => <ParticipantIdentity participant={row.original} />,
    },
    {
      id: 'contact',
      header: 'Contact',
      size: 240,
      enableSorting: false,
      cell: ({ row }) => <ParticipantContact participant={row.original} />,
    },
    {
      id: 'invitation',
      header: 'Invitation',
      size: 200,
      enableSorting: false,
      cell: ({ row }) => <InvitationStatus participant={row.original} />,
    },
    {
      id: 'steps',
      header: 'Steps',
      size: 220,
      enableSorting: false,
      cell: ({ row }) => <StepsProgress participant={row.original} />,
    },
    {
      id: 'eligibility',
      header: 'Offers',
      size: 200,
      enableSorting: false,
      cell: ({ row }) => <OfferEligibility participant={row.original} steps={steps} />,
    },
  ];
}
