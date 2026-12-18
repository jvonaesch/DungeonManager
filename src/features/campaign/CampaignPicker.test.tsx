import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CampaignPicker } from './CampaignPicker';
import { useCampaign } from './campaignStore';

vi.mock('./browserSupport', async (original) => ({
  ...(await original<typeof import('./browserSupport')>()),
  browserStorageWritable: () => true,
}));

const createCampaign = vi.fn(async () => true);

afterEach(() => {
  createCampaign.mockClear();
});

function renderPicker() {
  useCampaign.setState({ createCampaign, loadRecent: async () => undefined });
  render(<CampaignPicker />);
  fireEvent.click(screen.getByRole('button', { name: 'Create a campaign' }));
  return screen.getByLabelText('Campaign name');
}

describe('CampaignPicker: Create a campaign', () => {
  it('creates a browser campaign with the entered name', async () => {
    const input = renderPicker();
    fireEvent.change(input, { target: { value: 'Curse of the Crypt' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(createCampaign).toHaveBeenCalledWith('Curse of the Crypt', 'dnd5e');
    expect(await screen.findByRole('button', { name: 'Create a campaign' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('explains an invalid name instead of creating', () => {
    const input = renderPicker();
    fireEvent.change(input, { target: { value: 'a/b' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(createCampaign).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });
});
