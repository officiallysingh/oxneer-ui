import { isKind, labelOf, nameOf, type Labelled } from '../wire';

type Status = Labelled<'DRAFT' | 'LIVE'>;

interface SoftClose {
  type: Labelled<'SOFT_CLOSE_POLICY'>;
  duration: string;
}
interface ReservePrice {
  type: Labelled<'RESERVE_PRICE_POLICY'>;
  amount: number;
}

describe('a labelled enum', () => {
  const live: Status = { LIVE: 'Live' };

  test('nameOf reads the name', () => {
    expect(nameOf(live)).toBe('LIVE');
  });

  test('labelOf reads the label the backend gave', () => {
    expect(labelOf(live)).toBe('Live');
  });
});

describe('isKind', () => {
  // Through a function, so that the compiler knows only "a policy", as it does for an answer.
  const anyPolicy = (policy: SoftClose | ReservePrice) => policy;
  const softClose = anyPolicy({
    type: { SOFT_CLOSE_POLICY: 'Soft Close Policy' },
    duration: 'PT2M',
  });

  test('is true for the kind an answer names with a labelled enum', () => {
    expect(isKind(softClose, 'SOFT_CLOSE_POLICY')).toBe(true);
    expect(isKind(softClose, 'RESERVE_PRICE_POLICY')).toBe(false);
  });

  test('is true for the kind a request names with the name alone', () => {
    const step = { type: 'TNC_FORM_STEP' as const, tncText: 'Be nice.' };

    expect(isKind(step, 'TNC_FORM_STEP')).toBe(true);
  });
});
