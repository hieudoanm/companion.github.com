import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardPage from '@/app/apps/dashboard/page';
import {
  clearGithubCache,
  ghGraphqlCached,
  type RepoNode,
  type ViewerReposResponse,
} from '@/lib/github';

vi.mock('@/lib/github', () => ({
  clearGithubCache: vi.fn(),
  clearToken: vi.fn(),
  ghGraphqlCached: vi.fn(),
  checkStateOf: (node: {
    defaultBranchRef?: {
      target: { statusCheckRollup?: { state?: string } | null } | null;
    } | null;
  }) => node.defaultBranchRef?.target?.statusCheckRollup?.state ?? null,
}));
vi.mock('@/components/GitHubGate', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/DashboardTabs', () => ({
  default: () => <div>dashboard tabs</div>,
}));

const graphql = vi.mocked(ghGraphqlCached);
const clearCache = vi.mocked(clearGithubCache);

const repo = (name: string, overrides: Partial<RepoNode> = {}): RepoNode => ({
  nameWithOwner: name,
  url: `https://github.com/${name}`,
  homepageUrl: null,
  isPrivate: false,
  stargazerCount: 1,
  forkCount: 2,
  issues: { totalCount: 3 },
  pullRequests: { totalCount: 4 },
  defaultBranchRef: { target: { statusCheckRollup: { state: 'SUCCESS' } } },
  ...overrides,
});

const payload = (nodes: (RepoNode | null)[]): ViewerReposResponse => ({
  data: { viewer: { repositories: { nodes } } },
});

describe('DashboardPage', () => {
  beforeEach(() => {
    graphql.mockReset();
    clearCache.mockReset();
  });

  it('loads, filters, sorts, and renders repository rows', async () => {
    graphql.mockResolvedValue(
      payload([
        repo('me/zed', { stargazerCount: 5 }),
        null,
        repo('me/alpha', {
          stargazerCount: 5,
          homepageUrl: 'https://alpha.example',
          isPrivate: true,
          defaultBranchRef: null,
        }),
        repo('me/middle', {
          stargazerCount: 9,
          defaultBranchRef: { target: null },
        }),
      ])
    );
    render(<DashboardPage />);
    expect(screen.getAllByText('Repository').length).toBeGreaterThan(0);
    expect(await screen.findByText('me/zed')).toBeInTheDocument();
    const links = screen.getAllByRole('link').map((a) => a.textContent);
    expect(links.indexOf('me/middle')).toBeLessThan(links.indexOf('me/alpha'));
    expect(links.indexOf('me/alpha')).toBeLessThan(links.indexOf('me/zed'));
    expect(
      screen.getByTitle('Site: https://alpha.example')
    ).toBeInTheDocument();
    expect(screen.getByText('Private')).toHaveClass('badge-warning');
    expect(screen.getAllByText('Public')[0]).toHaveClass('badge-success');
    expect(screen.getByText('CI ✓')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('filters repository rows by name, homepage, and visibility', async () => {
    graphql.mockResolvedValue(
      payload([
        repo('me/alpha', {
          homepageUrl: 'https://alpha.example',
          isPrivate: true,
        }),
        repo('me/zed'),
      ])
    );
    render(<DashboardPage />);
    expect(await screen.findByText('me/alpha')).toBeInTheDocument();
    const search = screen.getByLabelText('Search repositories');

    fireEvent.change(search, { target: { value: 'alpha.example' } });
    expect(screen.getByText('me/alpha')).toBeInTheDocument();
    expect(screen.queryByText('me/zed')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'private' } });
    expect(screen.getByText('me/alpha')).toBeInTheDocument();
    expect(screen.queryByText('me/zed')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'missing' } });
    expect(
      screen.getByText('No repositories match “missing”.')
    ).toBeInTheDocument();
  });

  it('shows GraphQL error messages', async () => {
    graphql.mockResolvedValue({ errors: [{ message: 'rate limited' }] });
    render(<DashboardPage />);
    expect(await screen.findByText('rate limited')).toBeInTheDocument();
  });

  it('shows request failure messages', async () => {
    graphql.mockRejectedValue(new Error('network exploded'));
    render(<DashboardPage />);
    expect(await screen.findByText('network exploded')).toBeInTheDocument();
  });

  it('handles missing data as an empty repository state', async () => {
    graphql.mockResolvedValue({});
    render(<DashboardPage />);
    expect(await screen.findByText('No repositories.')).toBeInTheDocument();
    expect(screen.queryByText('me/zed')).not.toBeInTheDocument();
  });

  it('refreshes by clearing cache, resetting state, and loading again', async () => {
    graphql
      .mockResolvedValueOnce(payload([repo('me/first')]))
      .mockResolvedValueOnce(payload([repo('me/second')]));
    render(<DashboardPage />);
    expect(await screen.findByText('me/first')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(clearCache).toHaveBeenCalled();
    expect(await screen.findByText('me/second')).toBeInTheDocument();
    expect(graphql).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('me/first')).not.toBeInTheDocument();
  });
});
