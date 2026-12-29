import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ArtifactsPage from '@/app/apps/dashboard/artifacts/page';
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
const isoIn = (ms: number) => new Date(Date.now() + ms).toISOString();

const artifact = (id: number, overrides: Record<string, unknown> = {}) => ({
  id,
  name: `artifact-${id}`,
  size_in_bytes: 1024 * id,
  url: `https://api.github.com/repos/me/one/actions/artifacts/${id}`,
  archive_download_url: `https://api.github.com/repos/me/one/actions/artifacts/${id}/zip`,
  expired: false,
  created_at: isoAgo(id * 60_000),
  expires_at: isoIn(id * 86_400_000),
  updated_at: isoAgo(id * 30_000),
  digest: `sha256:${id}`,
  workflow_run: {
    id: 9000 + id,
    head_branch: 'main',
    head_sha: `sha-${id}`,
  },
  ...overrides,
});

const installRestMock = () => {
  rest.mockImplementation((path: string, init?: RequestInit) => {
    if (init?.method === 'DELETE') return Promise.resolve(null);
    if (path.startsWith('/user/repos')) {
      return Promise.resolve([
        { full_name: 'me/one', private: false },
        { full_name: 'me/two', private: true },
        { full_name: 'me/fail', private: false },
      ]);
    }
    if (path.includes('/repos/me/one/actions/artifacts')) {
      return Promise.resolve({
        total_count: 2,
        artifacts: [
          artifact(1, { name: 'coverage-report' }),
          artifact(2, {
            name: 'old-build',
            expired: true,
            size_in_bytes: 10 * 1024 * 1024,
            expires_at: isoAgo(60_000),
          }),
        ],
      });
    }
    if (path.includes('/repos/me/two/actions/artifacts')) {
      return Promise.resolve({
        total_count: 1,
        artifacts: [
          artifact(3, {
            name: 'desktop-bundle',
            size_in_bytes: 2048,
            workflow_run: {
              id: 9003,
              head_branch: 'feature/artifacts',
              head_sha: 'sha-3',
            },
          }),
        ],
      });
    }
    return Promise.reject(new Error('artifacts unavailable'));
  });
};

const rowFor = (text: string) =>
  screen.getByText(text).closest('div.rounded-box') as HTMLElement;

describe('ArtifactsPage', () => {
  beforeEach(() => {
    rest.mockReset();
    clearCache.mockReset();
  });

  it('aggregates artifacts with status, storage, metadata, and workflow links', async () => {
    installRestMock();
    render(<ArtifactsPage />);
    expect(await screen.findByText('coverage-report')).toBeInTheDocument();
    expect(screen.getByText('old-build')).toBeInTheDocument();
    expect(screen.getByText('desktop-bundle')).toBeInTheDocument();
    expect(screen.getByText('me/one')).toBeInTheDocument();
    expect(screen.getByText('me/two')).toBeInTheDocument();
    expect(screen.getByText('2 artifacts')).toBeInTheDocument();
    expect(screen.getByText('1 artifact')).toBeInTheDocument();
    expect(screen.getAllByText('active').length).toBeGreaterThan(0);
    expect(screen.getByText('expired')).toBeInTheDocument();
    expect(screen.getByText(/active storage/)).toHaveTextContent(
      '2 active · 1 expired · 3 KB active storage'
    );
    expect(screen.getByText(/feature\/artifacts ·/)).toBeInTheDocument();
    expect(screen.getAllByText(/expires in \d+d/).length).toBeGreaterThan(0);
    expect(
      screen.getByRole('link', { name: /coverage-report/ })
    ).toHaveAttribute('href', 'https://github.com/me/one/actions/runs/9001');
    expect(screen.getByText('Artifact retention')).toBeInTheDocument();
  });

  it('filters artifacts by repository, name, branch, status, and size', async () => {
    installRestMock();
    render(<ArtifactsPage />);
    expect(await screen.findByText('coverage-report')).toBeInTheDocument();
    const search = screen.getByLabelText('Search artifacts');

    fireEvent.change(search, { target: { value: 'me/two' } });
    expect(screen.queryByText('coverage-report')).not.toBeInTheDocument();
    expect(screen.getByText('desktop-bundle')).toBeInTheDocument();
    expect(screen.getByText(/1 of 3 shown/)).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'feature/artifacts' } });
    expect(screen.getByText('desktop-bundle')).toBeInTheDocument();
    expect(screen.queryByText('coverage-report')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'expired' } });
    expect(screen.getByText('old-build')).toBeInTheDocument();
    expect(screen.queryByText('coverage-report')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'missing' } });
    expect(
      screen.getByText('No artifacts match “missing”.')
    ).toBeInTheDocument();
  });

  it('requires confirmation before permanently deleting an artifact', async () => {
    installRestMock();
    render(<ArtifactsPage />);
    expect(await screen.findByText('coverage-report')).toBeInTheDocument();
    const row = rowFor('coverage-report');

    fireEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    expect(screen.getByText('coverage-report')).toBeInTheDocument();
    fireEvent.click(within(row).getByRole('button', { name: 'Cancel' }));

    fireEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    fireEvent.click(within(row).getByRole('button', { name: 'Confirm' }));

    await waitFor(() => {
      expect(screen.queryByText('coverage-report')).not.toBeInTheDocument();
    });
    expect(rest).toHaveBeenCalledWith(
      '/repos/me/one/actions/artifacts/1',
      expect.objectContaining({ method: 'DELETE' })
    );
    expect(screen.getByText(/active storage/)).toHaveTextContent(
      '1 active · 1 expired · 2 KB active storage'
    );
  });

  it('keeps the artifact and shows an error when deletion fails', async () => {
    installRestMock();
    render(<ArtifactsPage />);
    expect(await screen.findByText('coverage-report')).toBeInTheDocument();
    rest.mockRejectedValue(new Error('delete unavailable'));
    const row = rowFor('coverage-report');
    fireEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    fireEvent.click(within(row).getByRole('button', { name: 'Confirm' }));

    expect(await screen.findByText('delete unavailable')).toBeInTheDocument();
    expect(screen.getByText('coverage-report')).toBeInTheDocument();
  });

  it('fetches additional artifact pages when a repository has more than one page', async () => {
    rest.mockImplementation((path: string) => {
      if (path.startsWith('/user/repos')) {
        return Promise.resolve([{ full_name: 'me/paged', private: false }]);
      }
      if (path.includes('page=2')) {
        return Promise.resolve({
          total_count: 101,
          artifacts: [artifact(101, { name: 'last-page-artifact' })],
        });
      }
      if (path.includes('/actions/artifacts')) {
        return Promise.resolve({
          total_count: 101,
          artifacts: Array.from({ length: 100 }, (_, index) =>
            artifact(index + 1, { name: `bulk-${index + 1}` })
          ),
        });
      }
      return Promise.reject(new Error('unused'));
    });
    render(<ArtifactsPage />);
    expect(await screen.findByText('last-page-artifact')).toBeInTheDocument();
    expect(
      rest.mock.calls.some(([path]) => String(path).includes('page=2'))
    ).toBe(true);
  });

  it('shows an empty state when repositories have no artifacts', async () => {
    rest.mockImplementation((path: string) => {
      if (path.startsWith('/user/repos')) {
        return Promise.resolve([{ full_name: 'me/empty', private: false }]);
      }
      if (path.includes('/actions/artifacts')) {
        return Promise.resolve({ total_count: 0, artifacts: [] });
      }
      return Promise.reject(new Error('unused'));
    });
    render(<ArtifactsPage />);
    expect(
      await screen.findByText('No workflow artifacts found.')
    ).toBeInTheDocument();
  });

  it('shows initial loading failures', async () => {
    rest.mockRejectedValue(new Error('artifact list unavailable'));
    render(<ArtifactsPage />);
    expect(
      await screen.findByText('artifact list unavailable')
    ).toBeInTheDocument();
  });

  it('refreshes artifacts and clears the cache', async () => {
    installRestMock();
    render(<ArtifactsPage />);
    expect(await screen.findByText('coverage-report')).toBeInTheDocument();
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
