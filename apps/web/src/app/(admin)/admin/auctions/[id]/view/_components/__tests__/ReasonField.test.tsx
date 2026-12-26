import { render, screen } from '@testing-library/react';

import { ReasonField } from '../ReasonField';

describe('ReasonField', () => {
  it('announces a refusal that appears under the open field: it is mounted with its role, not given one later', () => {
    const { rerender } = render(
      <ReasonField
        value="Too blurry"
        onChange={() => undefined}
        refused={null}
        hint="5 to 255 characters."
        placeholder="Why"
      />,
    );
    const described = screen.getByRole('textbox').getAttribute('aria-describedby') ?? '';
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    rerender(
      <ReasonField
        value="Too blurry"
        onChange={() => undefined}
        refused="Give a reason of at least 5 characters."
        hint="5 to 255 characters."
        placeholder="Why"
      />,
    );

    const note = document.getElementById(described);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Give a reason of at least 5 characters.');
    // The described element stays; the alert is a new element inside it.
    expect(note).not.toHaveAttribute('role');
    expect(note).toContainElement(alert);
  });
});
