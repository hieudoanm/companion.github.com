import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PullsPage from '@/app/apps/dashboard/pulls/page';
import {
  clearGithubCache,
  ghGraphqlCached,
  ghRest,
  type PullNode,
  type PullSearchResponse,
} from '@/lib/github';

vi.mock('@/lib/github', () => ({
  clearGithubCache: vi.fn(),
  clearToken: vi.fn(),
  ghGraphqlCached: vi.fn(),
  ghRest: vi.fn(),
  checkStateOf: (node: {
    commits?: {
      nodes: { commit: { statusCheckRollup?: { state?: string } | null } }[];
    };
  }) => node.commits?.nodes.at(-1)?.commit.statusCheckRollup?.state ?? null,
}));
vi.mock('@/components/GitHubGate', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/DashboardTabs', () => ({
  default: () => <div>dashboard tabs</div>,
}));

const graphql = vi.mocked(ghGraphqlCached);
const rest = vi.mocked(ghRest);
const clearCache = vi.mocked(clearGithubCache);

const pr = (number: number, overrides: Partial<PullNode> = {}): PullNode => ({
  number,
  title: `Pull request ${number}`,
  url: `https://github.com/me/repo/pull/${number}`,
  isDraft: false,
  mergeable: 'MERGEABLE',
  reviewDecision: null,
  updatedAt: '2025-01-01T00:00:00Z',
  author: { login: 'octocat' },
  repository: { nameWithOwner: 'me/repo' },
  headRefName: 'feature',
  baseRefName: 'main',
  commits: { nodes: [{ commit: { statusCheckRollup: { state: 'SUCCESS' } } }] },
  ...overrides,
});

const payload = (
  nodes: (PullNode | null)[],
  pageInfo = { hasNextPage: false, endCursor: null as string | null },
  login = 'octocat'
): PullSearchResponse => ({
  data: { viewer: { login }, search: { pageInfo, nodes } },
});

const rowFor = (text: string) =>
  screen.getByText(text).closest('div.rounded-box') as HTMLElement;

describe('PullsPage', () => {
  beforeEach(() => {
    graphql.mockReset();
    rest.mockReset();
    clearCache.mockReset();
    rest.mockResolvedValue({ total_count: 123 });
  });

  it('renders grouped pull requests with mergeability and CI states', async () => {
    graphql.mockResolvedValue(
      payload([
        pr(1),
        pr(2, { title: 'Second feature PR' }),
        pr(3, {
          title: 'Draft PR',
          isDraft: true,
          headRefName: '',
          repository: { nameWithOwner: 'me/other' },
        }),
        pr(4, {
          title: 'Conflicting PR',
          mergeable: 'CONFLICTING',
          headRefName: 'bugfix',
          repository: { nameWithOwner: 'me/other' },
        }),
        pr(5, {
          title: 'Broken CI PR',
          headRefName: 'bugfix',
          repository: { nameWithOwner: 'me/other' },
          commits: {
            nodes: [{ commit: { statusCheckRollup: { state: 'FAILURE' } } }],
          },
        }),
        null,
      ])
    );
    render(<PullsPage />);
    expect(await screen.findByText('Pull request 1')).toBeInTheDocument();
    expect(screen.getAllByText('feature').length).toBeGreaterThan(0);
    expect(screen.getAllByText('2 PRs').length).toBeGreaterThan(0);
    expect(screen.getByText('(unknown branch)')).toBeInTheDocument();
    expect(screen.getByText('draft')).toBeInTheDocument();
    expect(
      within(rowFor('Pull request 1')).getByRole('button', {
        name: 'Squash & merge',
      })
    ).toBeEnabled();
    expect(
      within(rowFor('Draft PR')).getByRole('button', { name: 'Squash & merge' })
    ).toBeDisabled();
    expect(
      within(rowFor('Draft PR')).getByTitle('Draft PR')
    ).toBeInTheDocument();
    expect(
      within(rowFor('Conflicting PR')).getByTitle('Not mergeable (conflicting)')
    ).toBeInTheDocument();
    expect(
      within(rowFor('Broken CI PR')).getByTitle('CI failed')
    ).toBeInTheDocument();
    expect(
      screen.getAllByText('octocat · feature → main').length
    ).toBeGreaterThan(0);
    expect(await screen.findByText(/of 3/)).toBeInTheDocument();
  });

  it('filters pull requests by title, repository, branch, and author', async () => {
    graphql.mockResolvedValue(
      payload([
        pr(1, {
          title: 'Fix login',
          headRefName: 'fix-login',
          author: { login: 'alice' },
        }),
        pr(2, {
          title: 'Add docs',
          repository: { nameWithOwner: 'me/docs' },
          headRefName: 'docs',
        }),
      ])
    );
    render(<PullsPage />);
    expect(await screen.findByText('Fix login')).toBeInTheDocument();
    const search = screen.getByLabelText('Search pull requests');

    fireEvent.change(search, { target: { value: 'me/docs' } });
    expect(screen.queryByText('Fix login')).not.toBeInTheDocument();
    expect(screen.getByText('Add docs')).toBeInTheDocument();
    expect(screen.getByText(/1 of 2\s+PRs/)).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'alice' } });
    expect(screen.getByText('Fix login')).toBeInTheDocument();
    expect(screen.queryByText('Add docs')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: '#1' } });
    expect(screen.getByText('Fix login')).toBeInTheDocument();
    expect(screen.queryByText('Add docs')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'missing' } });
    expect(
      screen.getByText('No pull requests match “missing”.')
    ).toBeInTheDocument();
  });

  it('squash-merges a pull request and animates it out of the list', async () => {
    graphql.mockResolvedValue(payload([pr(1)]));
    rest.mockImplementation((path: string) => {
      if (path.includes('/merge'))
        return Promise.resolve({ merged: true, message: 'Merged' });
      return Promise.resolve({ total_count: 1 });
    });
    render(<PullsPage />);
    expect(await screen.findByText('Pull request 1')).toBeInTheDocument();
    fireEvent.click(
      within(rowFor('Pull request 1')).getByRole('button', {
        name: 'Squash & merge',
      })
    );
    expect(await screen.findByText('merged')).toBeInTheDocument();
    expect(rest).toHaveBeenCalledWith(
      '/repos/me/repo/pulls/1/merge',
      expect.objectContaining({ method: 'PUT' })
    );
    expect(clearCache).toHaveBeenCalled();
    await waitFor(
      () =>
        expect(screen.queryByText('Pull request 1')).not.toBeInTheDocument(),
      {
        timeout: 1000,
      }
    );
  });

  it('shows an API message when GitHub does not merge', async () => {
    graphql.mockResolvedValue(payload([pr(1)]));
    rest.mockImplementation((path: string) => {
      if (path.includes('/merge'))
        return Promise.resolve({ merged: false, message: 'merge blocked' });
      return Promise.resolve({ total_count: 1 });
    });
    render(<PullsPage />);
    expect(await screen.findByText('Pull request 1')).toBeInTheDocument();
    fireEvent.click(
      within(rowFor('Pull request 1')).getByRole('button', {
        name: 'Squash & merge',
      })
    );
    expect(await screen.findByText('merge blocked')).toBeInTheDocument();
    expect(screen.getByText('Pull request 1')).toBeInTheDocument();
  });

  it('shows request errors when merging fails', async () => {
    graphql.mockResolvedValue(payload([pr(1)]));
    rest.mockImplementation((path: string) => {
      if (path.includes('/merge'))
        return Promise.reject(new Error('merge exploded'));
      return Promise.resolve({ total_count: 1 });
    });
    render(<PullsPage />);
    expect(await screen.findByText('Pull request 1')).toBeInTheDocument();
    fireEvent.click(
      within(rowFor('Pull request 1')).getByRole('button', {
        name: 'Squash & merge',
      })
    );
    expect(await screen.findByText('merge exploded')).toBeInTheDocument();
  });

  it('paginates forward and backward using cursors', async () => {
    graphql.mockImplementation((key: string) => {
      if (key === 'pulls:first') {
        return Promise.resolve(
          payload([pr(1)], { hasNextPage: true, endCursor: 'cursor-1' })
        );
      }
      return Promise.resolve(payload([pr(2, { title: 'Second page PR' })]));
    });
    render(<PullsPage />);
    expect(await screen.findByText('Pull request 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '← Prev' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    expect(await screen.findByText('Second page PR')).toBeInTheDocument();
    expect(screen.getByText(/Page 2/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '← Prev' }));
    expect(await screen.findByText('Pull request 1')).toBeInTheDocument();
    expect(screen.getByText(/Page 1/)).toBeInTheDocument();
  });

  it('refreshes back to the first page and clears the cache', async () => {
    graphql.mockResolvedValue(payload([pr(1)]));
    render(<PullsPage />);
    expect(await screen.findByText('Pull request 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(clearCache).toHaveBeenCalled();
    await waitFor(() => expect(graphql).toHaveBeenCalledTimes(2));
    expect(screen.getByText(/Page 1/)).toBeInTheDocument();
  });

  it('renders empty state and GraphQL errors', async () => {
    graphql.mockResolvedValueOnce(payload([]));
    const { unmount } = render(<PullsPage />);
    expect(await screen.findByText('No open PRs.')).toBeInTheDocument();
    unmount();

    graphql.mockResolvedValueOnce({ errors: [{ message: 'search failed' }] });
    render(<PullsPage />);
    expect(await screen.findByText('search failed')).toBeInTheDocument();
  });

  it('renders request failures and tolerates total-count failures', async () => {
    graphql.mockRejectedValueOnce(new Error('pulls unavailable'));
    const { unmount } = render(<PullsPage />);
    expect(await screen.findByText('pulls unavailable')).toBeInTheDocument();
    unmount();

    graphql.mockResolvedValueOnce(payload([pr(1)]));
    rest.mockRejectedValue(new Error('count unavailable'));
    render(<PullsPage />);
    expect(await screen.findByText('Pull request 1')).toBeInTheDocument();
  });
});
