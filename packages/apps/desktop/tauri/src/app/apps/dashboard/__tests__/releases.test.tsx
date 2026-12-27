import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReleasesPage from '@/app/apps/dashboard/releases/page';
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

const release = (id: number, overrides: Record<string, unknown> = {}) => ({
  id,
  tag_name: `v1.${id}.0`,
  name: `Release ${id}`,
  draft: false,
  prerelease: false,
  html_url: `https://github.com/me/one/releases/tag/v1.${id}.0`,
  target_commitish: 'main',
  created_at: isoAgo(id * 60_000),
  published_at: isoAgo(id * 30_000),
  author: { login: 'octocat' },
  assets: [
    {
      size: 1024 * id,
      download_count: id * 3,
      browser_download_url: `https://github.com/me/one/releases/download/v1.${id}.0/app.zip`,
    },
  ],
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
    if (path.includes('/repos/me/one/releases')) {
      return Promise.resolve([
        release(1, {
          name: 'Companion desktop v1',
          tag_name: 'v1.0.0',
          html_url: 'https://github.com/me/one/releases/tag/v1.0.0',
          assets: [
            {
              size: 1024,
              download_count: 20,
              browser_download_url:
                'https://github.com/me/one/releases/download/v1.0.0/app.zip',
            },
          ],
        }),
        release(2, {
          name: null,
          tag_name: 'v1.1.0-beta',
          html_url: 'https://github.com/me/one/releases/tag/v1.1.0-beta',
          prerelease: true,
          target_commitish: 'release/1.1',
          assets: [
            {
              size: 2048,
              download_count: 5,
              browser_download_url:
                'https://github.com/me/one/releases/download/v1.1.0-beta/app.zip',
            },
            {
              size: 1024,
              download_count: 2,
              browser_download_url:
                'https://github.com/me/one/releases/download/v1.1.0-beta/checksums.txt',
            },
          ],
        }),
      ]);
    }
    if (path.includes('/repos/me/two/releases')) {
      return Promise.resolve([
        release(3, {
          name: 'Internal candidate',
          tag_name: 'v2.0.0-rc.1',
          draft: true,
          published_at: null,
          html_url: 'https://github.com/me/two/releases/tag/v2.0.0-rc.1',
          assets: [],
        }),
      ]);
    }
    return Promise.reject(new Error('releases unavailable'));
  });
};

const rowFor = (text: string) =>
  screen.getByText(text).closest('div.rounded-box') as HTMLElement;

describe('ReleasesPage', () => {
  beforeEach(() => {
    rest.mockReset();
    clearCache.mockReset();
  });

  it('aggregates releases with status, assets, metadata, and release links', async () => {
    installRestMock();
    render(<ReleasesPage />);
    expect(await screen.findByText('Companion desktop v1')).toBeInTheDocument();
    expect(screen.getAllByText('v1.1.0-beta').length).toBeGreaterThan(0);
    expect(screen.getByText('Internal candidate')).toBeInTheDocument();
    expect(screen.getByText('stable')).toBeInTheDocument();
    expect(screen.getByText('prerelease')).toBeInTheDocument();
    expect(screen.getByText('draft')).toBeInTheDocument();
    expect(screen.getByText(/in assets/)).toHaveTextContent(
      '3 releases · 1 drafts · 1 prereleases · 3 assets · 4 KB in assets'
    );
    expect(screen.getByText(/release\/1.1 ·/)).toBeInTheDocument();
    expect(screen.getByText(/7\s+downloads/)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Companion desktop v1/ })
    ).toHaveAttribute('href', 'https://github.com/me/one/releases/tag/v1.0.0');
    expect(screen.getByText('Release deletion')).toBeInTheDocument();
  });

  it('filters releases by repository, tag, target branch, and status', async () => {
    installRestMock();
    render(<ReleasesPage />);
    expect(await screen.findByText('Companion desktop v1')).toBeInTheDocument();
    const search = screen.getByLabelText('Search releases');

    fireEvent.change(search, { target: { value: 'me/two' } });
    expect(screen.queryByText('Companion desktop v1')).not.toBeInTheDocument();
    expect(screen.getByText('Internal candidate')).toBeInTheDocument();
    expect(screen.getByText(/1 of 3 shown/)).toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'v1.1.0-beta' } });
    expect(screen.getAllByText('v1.1.0-beta').length).toBeGreaterThan(0);
    expect(screen.queryByText('Companion desktop v1')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'release/1.1' } });
    expect(screen.getAllByText('v1.1.0-beta').length).toBeGreaterThan(0);
    expect(screen.queryByText('Internal candidate')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'draft' } });
    expect(screen.getByText('Internal candidate')).toBeInTheDocument();
    expect(screen.queryByText('Companion desktop v1')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'missing' } });
    expect(
      screen.getByText('No releases match “missing”.')
    ).toBeInTheDocument();
  });

  it('requires confirmation before permanently deleting a release', async () => {
    installRestMock();
    render(<ReleasesPage />);
    expect(await screen.findByText('Companion desktop v1')).toBeInTheDocument();
    const row = rowFor('Companion desktop v1');

    fireEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    expect(screen.getByText('Companion desktop v1')).toBeInTheDocument();
    fireEvent.click(within(row).getByRole('button', { name: 'Cancel' }));

    fireEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    fireEvent.click(within(row).getByRole('button', { name: 'Confirm' }));

    await waitFor(() => {
      expect(
        screen.queryByText('Companion desktop v1')
      ).not.toBeInTheDocument();
    });
    expect(rest).toHaveBeenCalledWith(
      '/repos/me/one/releases/1',
      expect.objectContaining({ method: 'DELETE' })
    );
    expect(screen.getByText(/in assets/)).toHaveTextContent(
      '2 releases · 1 drafts · 1 prereleases · 2 assets · 3 KB in assets'
    );
  });

  it('keeps the release and shows an error when deletion fails', async () => {
    installRestMock();
    render(<ReleasesPage />);
    expect(await screen.findByText('Companion desktop v1')).toBeInTheDocument();
    rest.mockRejectedValue(new Error('delete unavailable'));
    const row = rowFor('Companion desktop v1');
    fireEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    fireEvent.click(within(row).getByRole('button', { name: 'Confirm' }));

    expect(await screen.findByText('delete unavailable')).toBeInTheDocument();
    expect(screen.getByText('Companion desktop v1')).toBeInTheDocument();
  });

  it('fetches additional release pages when a repository has more than one page', async () => {
    rest.mockImplementation((path: string) => {
      if (path.startsWith('/user/repos')) {
        return Promise.resolve([{ full_name: 'me/paged', private: false }]);
      }
      if (path.includes('page=2')) {
        return Promise.resolve([
          release(101, {
            name: 'last-page-release',
            html_url: 'https://github.com/me/paged/releases/tag/v1.101.0',
          }),
        ]);
      }
      if (path.includes('/releases')) {
        return Promise.resolve(
          Array.from({ length: 100 }, (_, index) =>
            release(index + 1, { name: `bulk-${index + 1}` })
          )
        );
      }
      return Promise.reject(new Error('unused'));
    });
    render(<ReleasesPage />);
    expect(await screen.findByText('last-page-release')).toBeInTheDocument();
    expect(
      rest.mock.calls.some(([path]) => String(path).includes('page=2'))
    ).toBe(true);
  });

  it('shows an empty state when repositories have no releases', async () => {
    rest.mockImplementation((path: string) => {
      if (path.startsWith('/user/repos')) {
        return Promise.resolve([{ full_name: 'me/empty', private: false }]);
      }
      if (path.includes('/releases')) return Promise.resolve([]);
      return Promise.reject(new Error('unused'));
    });
    render(<ReleasesPage />);
    expect(await screen.findByText('No releases found.')).toBeInTheDocument();
  });

  it('shows initial loading failures', async () => {
    rest.mockRejectedValue(new Error('release list unavailable'));
    render(<ReleasesPage />);
    expect(
      await screen.findByText('release list unavailable')
    ).toBeInTheDocument();
  });

  it('refreshes releases and clears the cache', async () => {
    installRestMock();
    render(<ReleasesPage />);
    expect(await screen.findByText('Companion desktop v1')).toBeInTheDocument();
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
