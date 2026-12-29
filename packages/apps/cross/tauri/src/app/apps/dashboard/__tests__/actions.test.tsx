import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ActionsPage from '@/app/apps/dashboard/actions/page';
import { clearGithubCache, ghRest } from '@/lib/github';

vi.mock('@/lib/github', () => ({
  clearGithubCache: vi.fn(),
  clearToken: vi.fn(),
  ghRest: vi.fn(),
}));
vi.mock('@/components/GitHubGate', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/DashboardTabs', () => ({
  default: () => <div>dashboard tabs</div>,
}));

const rest = vi.mocked(ghRest);
const clearCache = vi.mocked(clearGithubCache);

const isoAgo = (ms: number) => new Date(Date.now() - ms).toISOString();

const run = (
  id: number,
  status: string,
  createdAt: string,
  overrides: Record<string, unknown> = {}
) => ({
  id,
  name: `Workflow ${id}`,
  display_title: `Build ${id}`,
  status,
  html_url: `https://github.com/me/repo/actions/runs/${id}`,
  created_at: createdAt,
  head_branch: 'main',
  event: 'push',
  run_attempt: 1,
  ...overrides,
});

const installRestMock = () => {
  rest.mockImplementation((path: string) => {
    if (path.startsWith('/user/repos')) {
      return Promise.resolve([
        { full_name: 'me/one', private: false },
        { full_name: 'me/two', private: true },
        { full_name: 'me/fail', private: false },
      ]);
    }
    if (path.includes('/jobs')) {
      if (path.includes('/runs/3/'))
        return Promise.reject(new Error('jobs unavailable'));
      return Promise.resolve({
        jobs: [
          { labels: ['macos-latest', 'extra'] },
          { labels: ['macos-latest'] },
          { labels: ['ubuntu-latest'] },
          { labels: null },
        ],
      });
    }
    if (path.includes('/repos/me/one/actions/runs')) {
      return Promise.resolve({
        workflow_runs: [
          run(1, 'in_progress', isoAgo(30_000)),
          run(2, 'queued', isoAgo(2 * 60_000)),
          run(5, 'pending', isoAgo(4 * 86_400_000)),
          run(99, 'completed', isoAgo(1000)),
        ],
      });
    }
    if (path.includes('/repos/me/two/actions/runs')) {
      return Promise.resolve({
        workflow_runs: [
          run(3, 'waiting', isoAgo(3 * 3_600_000), { run_attempt: 2 }),
          run(4, 'requested', isoAgo(5 * 3_600_000)),
        ],
      });
    }
    return Promise.reject(new Error('repo runs unavailable'));
  });
};

describe('ActionsPage', () => {
  beforeEach(() => {
    rest.mockReset();
    clearCache.mockReset();
  });

  it('aggregates active workflow runs, runner pools, statuses, and ages', async () => {
    installRestMock();
    render(<ActionsPage />);
    expect(await screen.findByText('Workflow 1')).toBeInTheDocument();
    expect(screen.getByText('Workflow 5')).toBeInTheDocument();
    expect(screen.queryByText('Workflow 99')).not.toBeInTheDocument();
    expect(screen.getByText('me/one')).toBeInTheDocument();
    expect(screen.getByText('me/two')).toBeInTheDocument();
    expect(screen.getByText('3 runs')).toBeInTheDocument();
    expect(screen.getByText('2 runs')).toBeInTheDocument();
    expect(screen.getByText(/free tier cap/)).toHaveTextContent(
      '1 running · 4 queued · 8 macOS jobs (free tier cap: 5)'
    );
    expect(screen.getAllByText('running')[0]).toBeInTheDocument();
    expect(screen.getByText('queued')).toBeInTheDocument();
    expect(screen.getByText('waiting')).toBeInTheDocument();
    expect(screen.getByText('pending')).toBeInTheDocument();
    expect(screen.getByText('requested')).toBeInTheDocument();
    expect(screen.getAllByText('macos ×2').length).toBeGreaterThan(0);
    expect(screen.getAllByText('ubuntu').length).toBeGreaterThan(0);
    expect(screen.getByText(/attempt 2/)).toBeInTheDocument();
    expect(screen.getAllByText(/\d+s ago/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\d+m ago/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\d+h ago/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\d+d ago/).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /Workflow 1/ })).toHaveAttribute(
      'href',
      'https://github.com/me/repo/actions/runs/1'
    );
    expect(
      screen.getByText('Concurrent job limits (GitHub-hosted runners)')
    ).toBeInTheDocument();
    expect(screen.getByText('GitHub Enterprise')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'GitHub Docs — Actions limits' })
    ).toHaveAttribute(
      'href',
      'https://docs.github.com/en/actions/reference/limits'
    );
  });

  it('filters workflow runs by repository, status, branch, and runner', async () => {
    installRestMock();
    render(<ActionsPage />);
    expect(await screen.findByText('Workflow 1')).toBeInTheDocument();
    const search = screen.getByLabelText('Search workflow runs');

    fireEvent.change(search, { target: { value: 'me/two' } });
    expect(screen.queryByText('Workflow 1')).not.toBeInTheDocument();
    expect(screen.getByText('Workflow 3')).toBeInTheDocument();
    expect(screen.getByText('Workflow 4')).toBeInTheDocument();
    expect(screen.getByText(/free tier cap/)).toHaveTextContent(
      '0 running · 2 queued · 2 macOS jobs (free tier cap: 5)'
    );

    fireEvent.change(search, { target: { value: 'running' } });
    expect(screen.getByText('Workflow 1')).toBeInTheDocument();
    expect(screen.queryByText('Workflow 3')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'windows-latest' } });
    expect(
      screen.getByText('No workflow runs match “windows-latest”.')
    ).toBeInTheDocument();
  });

  it('sorts newest runs first', async () => {
    installRestMock();
    render(<ActionsPage />);
    expect(await screen.findByText('Workflow 1')).toBeInTheDocument();
    const rowOrder = screen
      .getAllByRole('link', { name: /Workflow/ })
      .map((a) => a.textContent);
    expect(rowOrder[0]).toContain('Workflow 1');
    expect(rowOrder[1]).toContain('Workflow 2');
  });

  it('shows an empty state when no active runs exist', async () => {
    rest.mockImplementation((path: string) => {
      if (path.startsWith('/user/repos')) {
        return Promise.resolve([{ full_name: 'me/empty', private: false }]);
      }
      if (path.includes('/actions/runs')) return Promise.resolve({});
      return Promise.reject(new Error('unused'));
    });
    render(<ActionsPage />);
    expect(
      await screen.findByText('No queued or running workflow runs.')
    ).toBeInTheDocument();
  });

  it('shows initial loading failures', async () => {
    rest.mockRejectedValue(new Error('actions unavailable'));
    render(<ActionsPage />);
    expect(await screen.findByText('actions unavailable')).toBeInTheDocument();
  });

  it('refreshes the run list and clears the cache', async () => {
    installRestMock();
    render(<ActionsPage />);
    expect(await screen.findByText('Workflow 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(clearCache).toHaveBeenCalled();
    await waitFor(() => {
      expect(
        rest.mock.calls.filter(([path]) =>
          String(path).startsWith('/user/repos')
        )
      ).toHaveLength(2);
    });
  });
});
