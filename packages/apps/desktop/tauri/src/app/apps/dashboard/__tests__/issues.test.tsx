import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import IssuesPage from '@/app/apps/dashboard/issues/page';
import {
  clearGithubCache,
  ghGraphqlCached,
  ghRest,
  type IssueNode,
  type IssueSearchResponse,
} from '@/lib/github';

vi.mock('@/lib/github', () => ({
  clearGithubCache: vi.fn(),
  clearToken: vi.fn(),
  ghGraphqlCached: vi.fn(),
  ghRest: vi.fn(),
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

const issue = (
  number: number,
  overrides: Partial<IssueNode> = {}
): IssueNode => ({
  number,
  title: `Issue ${number}`,
  url: `https://github.com/me/repo/issues/${number}`,
  state: 'OPEN',
  updatedAt: '2025-01-01T00:00:00Z',
  author: { login: 'octocat' },
  repository: { nameWithOwner: 'me/repo' },
  comments: { totalCount: 2 },
  labels: { nodes: [{ name: 'bug', color: 'd73a4a' }] },
  ...overrides,
});

const payload = (
  nodes: (IssueNode | null)[],
  pageInfo = { hasNextPage: false, endCursor: null as string | null },
  login = 'octocat'
): IssueSearchResponse => ({
  data: { viewer: { login }, search: { pageInfo, nodes } },
});

const rowFor = (text: string) =>
  screen.getByText(text).closest('div.rounded-box') as HTMLElement;

describe('IssuesPage', () => {
  beforeEach(() => {
    graphql.mockReset();
    rest.mockReset();
    clearCache.mockReset();
    rest.mockResolvedValue({ total_count: 83 });
  });

  it('renders grouped issues with labels, metadata, and close actions', async () => {
    graphql.mockResolvedValue(
      payload([
        issue(1),
        issue(2, { title: 'Second issue' }),
        issue(3, {
          title: 'Other repo issue',
          repository: { nameWithOwner: 'me/other' },
          comments: { totalCount: 1 },
          author: null,
          labels: {
            nodes: [{ name: 'enhancement', color: 'a2eeef' }, null],
          },
        }),
        null,
      ])
    );
    render(<IssuesPage />);
    expect(await screen.findByText('Issue 1')).toBeInTheDocument();
    expect(screen.getByText('Second issue')).toBeInTheDocument();
    expect(screen.getAllByText('2 issues').length).toBeGreaterThan(0);
    expect(screen.getByText('1 issue')).toBeInTheDocument();
    expect(screen.getAllByText('bug').length).toBeGreaterThan(0);
    expect(screen.getByText('enhancement')).toBeInTheDocument();
    expect(
      screen.getAllByText(/octocat · 2 comments · \d+d ago/).length
    ).toBeGreaterThan(0);
    expect(screen.getByText(/unknown · 1 comment ·/)).toBeInTheDocument();
    expect(
      within(rowFor('Issue 1')).getByRole('button', { name: 'Complete' })
    ).toBeEnabled();
    expect(
      within(rowFor('Issue 1')).getByRole('button', { name: 'Not planned' })
    ).toBeEnabled();
    expect(await screen.findByText(/of 2/)).toBeInTheDocument();
  });

  it('filters issues by title, repository, author, and label', async () => {
    graphql.mockResolvedValue(
      payload([
        issue(1, {
          title: 'Fix crash',
          author: { login: 'alice' },
          labels: { nodes: [{ name: 'bug', color: 'd73a4a' }] },
        }),
        issue(2, {
          title: 'Improve docs',
          repository: { nameWithOwner: 'me/docs' },
          labels: { nodes: [{ name: 'documentation', color: '0075ca' }] },
        }),
      ])
    );
    render(<IssuesPage />);
    expect(await screen.findByText('Fix crash')).toBeInTheDocument();
    const search = screen.getByLabelText('Search issues');

    fireEvent.change(search, { target: { value: 'documentation' } });
    expect(screen.queryByText('Fix crash')).not.toBeInTheDocument();
    expect(screen.getByText('Improve docs')).toBeInTheDocument();
    expect(screen.getByText(/1 of 2\s+issues/)).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'alice' } });
    expect(screen.getByText('Fix crash')).toBeInTheDocument();
    expect(screen.queryByText('Improve docs')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: '#1' } });
    expect(screen.getByText('Fix crash')).toBeInTheDocument();
    expect(screen.queryByText('Improve docs')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'missing' } });
    expect(screen.getByText('No issues match “missing”.')).toBeInTheDocument();
  });

  it('closes an issue as completed and animates it out of the list', async () => {
    graphql.mockResolvedValue(payload([issue(1)]));
    rest.mockImplementation((path: string) => {
      if (path.includes('/issues/1'))
        return Promise.resolve({ state: 'closed', state_reason: 'completed' });
      return Promise.resolve({ total_count: 1 });
    });
    render(<IssuesPage />);
    expect(await screen.findByText('Issue 1')).toBeInTheDocument();
    fireEvent.click(
      within(rowFor('Issue 1')).getByRole('button', { name: 'Complete' })
    );
    expect(await screen.findByText('closed as completed')).toBeInTheDocument();
    expect(rest).toHaveBeenCalledWith(
      '/repos/me/repo/issues/1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ state: 'closed', state_reason: 'completed' }),
      })
    );
    expect(clearCache).toHaveBeenCalled();
    await waitFor(
      () => expect(screen.queryByText('Issue 1')).not.toBeInTheDocument(),
      {
        timeout: 1000,
      }
    );
  });

  it('closes an issue as not planned', async () => {
    graphql.mockResolvedValue(payload([issue(1)]));
    rest.mockImplementation((path: string) => {
      if (path.includes('/issues/1'))
        return Promise.resolve({
          state: 'CLOSED',
          state_reason: 'not_planned',
        });
      return Promise.resolve({ total_count: 1 });
    });
    render(<IssuesPage />);
    expect(await screen.findByText('Issue 1')).toBeInTheDocument();
    fireEvent.click(
      within(rowFor('Issue 1')).getByRole('button', { name: 'Not planned' })
    );
    expect(
      await screen.findByText('closed as not planned')
    ).toBeInTheDocument();
    expect(rest).toHaveBeenCalledWith(
      '/repos/me/repo/issues/1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ state: 'closed', state_reason: 'not_planned' }),
      })
    );
  });

  it('keeps the issue when GitHub does not close it or the request fails', async () => {
    graphql.mockResolvedValue(payload([issue(1)]));
    rest.mockImplementation((path: string) => {
      if (path.includes('/issues/1')) return Promise.resolve({ state: 'OPEN' });
      return Promise.resolve({ total_count: 1 });
    });
    const { unmount } = render(<IssuesPage />);
    expect(await screen.findByText('Issue 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Complete' }));
    expect(await screen.findByText('not closed')).toBeInTheDocument();
    expect(screen.getByText('Issue 1')).toBeInTheDocument();
    unmount();

    graphql.mockResolvedValue(payload([issue(1)]));
    rest.mockImplementation((path: string) => {
      if (path.includes('/issues/1'))
        return Promise.reject(new Error('close exploded'));
      return Promise.resolve({ total_count: 1 });
    });
    render(<IssuesPage />);
    expect(await screen.findByText('Issue 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Complete' }));
    expect(await screen.findByText('close exploded')).toBeInTheDocument();
  });

  it('paginates forward and backward using cursors', async () => {
    graphql.mockImplementation((key: string) => {
      if (key === 'issues:first') {
        return Promise.resolve(
          payload([issue(1)], { hasNextPage: true, endCursor: 'cursor-1' })
        );
      }
      return Promise.resolve(
        payload([issue(2, { title: 'Second page issue' })])
      );
    });
    render(<IssuesPage />);
    expect(await screen.findByText('Issue 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '← Prev' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    expect(await screen.findByText('Second page issue')).toBeInTheDocument();
    expect(screen.getByText(/Page 2/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '← Prev' }));
    expect(await screen.findByText('Issue 1')).toBeInTheDocument();
    expect(screen.getByText(/Page 1/)).toBeInTheDocument();
  });

  it('refreshes back to the first page and clears the cache', async () => {
    graphql.mockResolvedValue(payload([issue(1)]));
    render(<IssuesPage />);
    expect(await screen.findByText('Issue 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(clearCache).toHaveBeenCalled();
    await waitFor(() => expect(graphql).toHaveBeenCalledTimes(2));
    expect(screen.getByText(/Page 1/)).toBeInTheDocument();
  });

  it('renders empty state and GraphQL errors', async () => {
    graphql.mockResolvedValueOnce(payload([]));
    const { unmount } = render(<IssuesPage />);
    expect(await screen.findByText('No open issues.')).toBeInTheDocument();
    unmount();

    graphql.mockResolvedValueOnce({ errors: [{ message: 'search failed' }] });
    render(<IssuesPage />);
    expect(await screen.findByText('search failed')).toBeInTheDocument();
  });

  it('renders request failures and tolerates total-count failures', async () => {
    graphql.mockRejectedValueOnce(new Error('issues unavailable'));
    const { unmount } = render(<IssuesPage />);
    expect(await screen.findByText('issues unavailable')).toBeInTheDocument();
    unmount();

    graphql.mockResolvedValueOnce(payload([issue(1)]));
    rest.mockRejectedValue(new Error('count unavailable'));
    render(<IssuesPage />);
    expect(await screen.findByText('Issue 1')).toBeInTheDocument();
  });
});
