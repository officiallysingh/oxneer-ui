import type { ManagedTypeKind } from '@oxneer/api';

/** An example of a name and a description, by kind. */
export const DETAILS_PLACEHOLDERS: Record<ManagedTypeKind, { name: string; description: string }> =
  {
    CATALOGUE: {
      name: 'Mobile phones',
      description: 'What is said of a mobile phone that is sold',
    },
    FORM: {
      name: 'Bidder profile',
      description: 'What a participant says of their company before bidding',
    },
  };
