import { ApiProblem, fieldOf, isApiProblem, problemOfAnswer, problemOfNoAnswer } from '../problem';
import { recordedAnswer } from '../testing/recorded';

function recordedProblem(file: string): ApiProblem {
  const answer = recordedAnswer(file);
  return problemOfAnswer(answer.status, answer.body);
}

describe('a Problem the backend answered', () => {
  test('carries the status, the code and the sentence for the user', () => {
    const problem = recordedProblem('176-user-patch-stale.json');

    expect(problem).toBeInstanceOf(Error);
    expect(isApiProblem(problem)).toBe(true);
    expect(problem.status).toBe(409);
    expect(problem.code).toBe('resource-changed');
    expect(problem.detail).toBe(
      'This was changed after you opened it. Reload it and make your change again',
    );
    expect(problem.message).toBe(problem.detail);
    expect(problem.violations).toEqual([]);
  });

  test('is() matches any of the codes it is given', () => {
    const problem = recordedProblem('176-user-patch-stale.json');

    expect(problem.is('resource-changed')).toBe(true);
    expect(problem.is('conflict', 'resource-changed')).toBe(true);
    expect(problem.is('conflict')).toBe(false);
  });

  test('a 400 names each broken field with its message', () => {
    const problem = recordedProblem('178-user-patch-invalid.json');

    expect(problem.is('method-argument-not-valid-exception')).toBe(true);
    expect(problem.violations).toEqual([
      { field: 'mobileNo', message: 'must match "^[6-9]\\d{9}$"' },
      { field: 'lastName', message: 'must match "^[A-Za-z]+(?: [A-Za-z]+)*$"' },
    ]);
  });

  test('a violation of a nested field keeps the whole path', () => {
    const problem = recordedProblem('022-create-auction-invalid.json');

    expect(problem.violations).toContainEqual({
      field: 'unit.openingPrice',
      message: 'Opening price must be greater than 0',
    });
    expect(problem.violations).toContainEqual({
      field: 'settings.auctioneers',
      message: 'must not be empty',
    });
  });
});

describe('the two 401s', () => {
  test('a session that ended says why, under the code "unauthorized"', () => {
    const problem = recordedProblem('186-session-replaced.json');

    expect(problem.status).toBe(401);
    expect(problem.is('unauthorized')).toBe(true);
    expect(problem.is('insufficient-authentication-exception')).toBe(false);
    expect(problem.detail).toBe(
      'Session expired: you signed in from another device or browser, or your account was changed',
    );
  });

  test('a call without a session has its own code', () => {
    const problem = recordedProblem('189-me-not-signed-in.json');

    expect(problem.status).toBe(401);
    expect(problem.is('insufficient-authentication-exception')).toBe(true);
    expect(problem.is('unauthorized')).toBe(false);
  });
});

describe('fieldOf', () => {
  test('reads the property out of the backend sentence', () => {
    expect(fieldOf({ details: 'Invalid value for property unit.openingPrice' })).toBe(
      'unit.openingPrice',
    );
  });

  test('reads the path of a definition’s value out of the violation’s code', () => {
    expect(fieldOf({ code: 'metadata.property.violation.brand', details: 'Enter the brand' })).toBe(
      'brand',
    );
    expect(fieldOf({ code: 'metadata.property.violation.accessories[0].name' })).toBe(
      'accessories[0].name',
    );
    expect(fieldOf({ code: 'metadata.property.violation.' })).toBeNull();
  });

  test('a refused record of a definition names every property at its path', () => {
    const answer = recordedAnswer('225-listing-values-refused.json');

    const problem = problemOfAnswer(answer.status, answer.body);

    expect(problem.code).toBe('validation-exception');
    expect(problem.violations).toEqual(
      expect.arrayContaining([
        { field: 'brand', message: 'Enter the brand' },
        { field: 'storage', message: 'Choose a storage size' },
        { field: 'accessories[0].name', message: 'Name the accessory' },
        { field: 'extra', message: expect.stringContaining('is not defined') },
        { field: 'display.size', message: expect.stringContaining('Decimal Number') },
        { field: 'colours[1]', message: expect.stringContaining('must not be null') },
      ]),
    );
    expect(problem.violations.every((violation) => violation.field !== null)).toBe(true);
  });

  test('is null when the violation names no property', () => {
    expect(fieldOf({ details: 'Something else' })).toBeNull();
    expect(fieldOf({ message: 'must not be empty' })).toBeNull();
  });
});

describe('a failure that is no Problem', () => {
  test('an answer with another body becomes "not-a-problem" with its status', () => {
    const problem = problemOfAnswer(502, '<html>Bad Gateway</html>');

    expect(problem.status).toBe(502);
    expect(problem.is('not-a-problem')).toBe(true);
    expect(problem.detail).toContain('502');
  });

  test('no answer at all becomes "network-error" with status 0', () => {
    const problem = problemOfNoAnswer();

    expect(problem.status).toBe(0);
    expect(problem.is('network-error')).toBe(true);
  });
});
