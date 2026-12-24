import { ApiProblem, isApiProblem, isUserAvailable } from '@oxneer/api';

import { namingWhatIsTaken } from '../userDuplicates';

jest.mock('@oxneer/api', () => ({
  ...jest.requireActual('@oxneer/api'),
  isUserAvailable: jest.fn(),
}));
jest.mock('@/lib/api', () => ({ api: {} }));

const askedAvailability = jest.mocked(isUserAvailable);

const DUPLICATE = new ApiProblem({
  status: 409,
  code: 'conflict',
  title: 'Conflict',
  detail: 'The request conflicts with existing data',
});

/** The backend has these values already. */
function taken(...values: string[]) {
  askedAvailability.mockImplementation((_api, query) =>
    Promise.resolve(!Object.values(query).some((value) => values.includes(String(value)))),
  );
}

beforeEach(() => askedAvailability.mockReset());

describe('namingWhatIsTaken', () => {
  it('adds the taken fields to a refusal as a duplicate, and keeps what the backend said', async () => {
    taken('asha.rao', '9876543210');

    const named = await namingWhatIsTaken(DUPLICATE, {
      username: 'asha.rao',
      emailId: 'asha@example.com',
      mobileNo: '9876543210',
    });

    expect(isApiProblem(named) && named.violations).toEqual([
      { field: 'username', message: '@asha.rao is already taken' },
      { field: 'mobileNo', message: 'Another user already has this mobile number' },
    ]);
    expect(named).toMatchObject({ status: 409, code: 'conflict', detail: DUPLICATE.detail });
  });

  it('asks only for what the request sent', async () => {
    taken('asha@example.com');

    const named = await namingWhatIsTaken(DUPLICATE, { emailId: 'asha@example.com' });

    expect(askedAvailability).toHaveBeenCalledTimes(1);
    expect(askedAvailability).toHaveBeenCalledWith({}, { emailId: 'asha@example.com' });
    expect(isApiProblem(named) && named.violations).toEqual([
      { field: 'emailId', message: 'Another user already has this email address' },
    ]);
  });

  it('leaves the refusal as it came when nothing asked for is taken', async () => {
    taken();

    expect(await namingWhatIsTaken(DUPLICATE, { emailId: 'asha@example.com' })).toBe(DUPLICATE);
  });

  it('leaves the refusal as it came when the question cannot be asked', async () => {
    askedAvailability.mockRejectedValue(new Error('no connection'));

    expect(await namingWhatIsTaken(DUPLICATE, { emailId: 'asha@example.com' })).toBe(DUPLICATE);
  });

  it('asks nothing for any other refusal', async () => {
    const changed = new ApiProblem({
      status: 409,
      code: 'resource-changed',
      title: 'Conflict',
      detail: 'This was changed after you opened it.',
    });
    const notAProblem = new Error('no connection');

    expect(await namingWhatIsTaken(changed, { emailId: 'asha@example.com' })).toBe(changed);
    expect(await namingWhatIsTaken(notAProblem, { emailId: 'asha@example.com' })).toBe(notAProblem);
    expect(askedAvailability).not.toHaveBeenCalled();
  });
});
