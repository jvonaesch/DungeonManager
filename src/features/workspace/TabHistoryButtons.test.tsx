import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { IDockviewHeaderActionsProps } from 'dockview-react';
import { TabHistoryButtons } from './TabHistoryButtons';
import { useUi } from '../../app/uiStore';
import { resetHistory } from './tabHistory';

const props = { group: { id: 'nope' } } as unknown as IDockviewHeaderActionsProps;

describe('TabHistoryButtons', () => {
  it('shows disabled back and forward arrows when there is no history', () => {
    useUi.setState({ phone: false });
    resetHistory(null);
    render(<TabHistoryButtons {...props} />);
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Forward' })).toBeDisabled();
  });

  it('is hidden on the phone', () => {
    useUi.setState({ phone: true });
    render(<TabHistoryButtons {...props} />);
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    useUi.setState({ phone: false });
  });
});
