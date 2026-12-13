import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LibraryDialog } from './LibraryDialog';
import { closeLibrary, manageLibrary } from './libraryPicker';
import { useItemLibrary } from './itemLibrary';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';

afterEach(() => closeLibrary());

describe('item library in the library dialog', () => {
  it('has an Items tab that lists the global library before the campaign one', async () => {
    await useCampaign.getState().openFs(new MemoryFs('Test', {}), 'folder');
    useItemLibrary.setState({ campaign: [{ name: 'Local lamp' }], global: [{ name: 'Global rope' }], error: null });
    render(<LibraryDialog />);
    manageLibrary();
    fireEvent.click(await screen.findByLabelText('Items', { selector: 'input', exact: false }));
    const sections = screen.getAllByRole('region', { hidden: true }).map((s) => s.getAttribute('aria-label'));
    expect(sections).toEqual(['All campaigns', 'This campaign']);
    expect(screen.getByText('Global rope')).toBeTruthy();
    expect(screen.getByText('Local lamp')).toBeTruthy();
  });
});
