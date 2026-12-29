import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import FollowingList, { type FollowingEntry } from '@/components/FollowingList';

const entries: FollowingEntry[] = [
  {
    username: 'org-one',
    id: 1,
    name: 'Org One',
    description: 'Build tools',
    link: 'https://github.com/org-one',
    type: 'Organization',
    category: 'Tools',
    subcategory: 'Build',
  },
  {
    username: 'org-two',
    id: 2,
    link: 'https://github.com/org-two',
    type: 'Organization',
    category: 'Tools',
    subcategory: 'CI',
  },
  {
    username: 'org-three',
    id: 3,
    name: 'Org Three',
    description: 'No subcategory',
    link: 'https://github.com/org-three',
    type: 'Organization',
    category: 'Languages',
  },
  {
    username: 'person',
    id: 4,
    name: 'Person Name',
    description: 'Writes Rust',
    link: 'https://github.com/person',
    type: 'User',
  },
];

describe('FollowingList', () => {
  it('groups organizations by category and subcategory and users under Personal', () => {
    render(<FollowingList entries={entries} />);
    expect(
      screen.getByRole('heading', { name: 'Tools (2)' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Build (1)' })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'CI (1)' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Languages (1)' })
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('heading', { name: 'Other (1)' }).length
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole('heading', { name: 'Personal (1)' })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Org One/ })).toHaveAttribute(
      'href',
      'https://github.com/org-one'
    );
    expect(screen.getAllByText('@org-two').length).toBeGreaterThan(0);
    expect(screen.getAllByText('-').length).toBeGreaterThan(0);
  });

  it('filters across names, usernames, categories, subcategories, and descriptions', () => {
    render(<FollowingList entries={entries} />);
    const search = screen.getByLabelText('Search followed accounts');
    fireEvent.change(search, { target: { value: 'rust' } });
    expect(screen.getByText('Person Name')).toBeInTheDocument();
    expect(screen.queryByText('Org One')).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'build' } });
    expect(screen.getByText('Org One')).toBeInTheDocument();
    expect(screen.queryByText('Person Name')).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'ORG-TWO' } });
    expect(screen.getAllByText('@org-two').length).toBeGreaterThan(0);
  });

  it('shows an empty search message preserving the query', () => {
    render(<FollowingList entries={entries} />);
    fireEvent.change(screen.getByLabelText('Search followed accounts'), {
      target: { value: 'missing' },
    });
    expect(
      screen.getByText('No accounts match “missing”.')
    ).toBeInTheDocument();
  });

  it('uses fallbacks for uncategorized organizations and empty input', () => {
    render(
      <FollowingList
        entries={[
          {
            username: 'loose-org',
            id: 8,
            link: 'https://github.com/loose-org',
            type: 'Organization',
          },
        ]}
      />
    );
    expect(
      screen.getAllByRole('heading', { name: 'Other (1)' }).length
    ).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText('Search followed accounts'), {
      target: { value: '   ' },
    });
    expect(screen.getAllByText('@loose-org').length).toBeGreaterThan(0);
  });
});
