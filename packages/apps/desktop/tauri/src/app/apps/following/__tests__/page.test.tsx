import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import FollowingPage, { metadata } from '@/app/apps/following/page';

describe('FollowingPage', () => {
  it('renders metadata-backed directory statistics and the following list', () => {
    const { container } = render(<FollowingPage />);
    expect(metadata.title).toBe('My Following');
    expect(
      screen.getByRole('heading', { name: 'My Following' })
    ).toBeInTheDocument();
    expect(screen.getByText(/accounts —/)).toBeInTheDocument();
    expect(
      container.querySelector(
        'a[href="https://github.com/hieudoanm?tab=following"]'
      )
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Search followed accounts')
    ).toBeInTheDocument();
  });
});
