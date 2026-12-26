/** An auction with a form step, and the form it asks for as the backend answers it. */
import type { Auction, DefinitionRevision, OwnStepForm } from '@oxneer/api';

import { auctionWith, TERMS } from './auction-fixture';

export const PROFILE = 'step-profile';
export const FORM_TYPE = 'type-profile';
export const FORM_REVISION = 2;

const text = { STRING: 'Text' };
const notBlank = (message: string) => ({
  type: { NOT_BLANK: 'Not Blank, Empty Null or Whitespace not allowed' },
  message,
});

/** A text that is required, a choice, a group with a required text and a number, a list, a file. */
export const FORM_DEFINITION = {
  typeId: FORM_TYPE,
  revision: FORM_REVISION,
  properties: [
    {
      name: 'occupation',
      label: 'Occupation',
      dataType: text,
      required: true,
      validators: [notBlank('Enter your occupation')],
    },
    {
      name: 'sector',
      label: 'Sector',
      dataType: text,
      required: false,
      validators: [
        {
          type: { ONE_OF: 'One of the Options' },
          message: 'Choose a sector',
          options: [
            { value: 'TRADE', label: 'Trade' },
            { value: 'INDUSTRY', label: 'Industry' },
          ],
        },
      ],
    },
    {
      name: 'company',
      label: 'Company',
      dataType: { GROUP: 'Group of Properties' },
      required: false,
      properties: [
        {
          name: 'name',
          label: 'Company name',
          dataType: text,
          required: true,
          validators: [notBlank('Enter the company name')],
        },
        {
          name: 'size',
          label: 'Employees',
          dataType: { INTEGER: 'Whole Number (-2B to 2B)' },
          required: false,
        },
      ],
    },
    {
      name: 'brands',
      label: 'Brands',
      dataType: { LIST: 'List of Values' },
      required: false,
      items: { dataType: text, required: false },
    },
    {
      name: 'licence',
      label: 'Trade licence',
      dataType: { FILE: 'File Upload (the id of an uploaded file)' },
      required: false,
    },
  ],
} as unknown as DefinitionRevision;

/** The form before its first answer, and answered. */
export const formWith = (values: Record<string, unknown> = {}): OwnStepForm =>
  ({ typeId: FORM_TYPE, revision: FORM_REVISION, values }) as OwnStepForm;

export const ANSWERS = {
  occupation: 'Trader',
  sector: 'TRADE',
  company: { name: 'Acme', size: 40 },
  brands: ['Acme', 'Bolt'],
};

/**
 * The fixture's auction with a form after its terms: a participation form the auctioneer
 * approves, unless `part` says otherwise.
 */
export function auctionWithForm(part: Record<string, unknown> = {}, rest = {}): Auction {
  const auction = auctionWith(rest);
  const terms = auction.workflow!.find((step) => step.id === TERMS)!;
  const profile = {
    id: PROFILE,
    name: 'Who is bidding',
    description: 'The auctioneer checks what you give here.',
    order: 2,
    mandatory: true,
    type: { PARTICIPATION_FORM_STEP: 'Participation Form Step' },
    phase: { PRE_AUCTION: 'Pre Auction' },
    typeId: FORM_TYPE,
    revision: FORM_REVISION,
    manualApproval: true,
    ...part,
  };
  return { ...auction, workflow: [terms, profile] } as unknown as Auction;
}
