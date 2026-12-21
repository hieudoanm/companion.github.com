import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ImgHTMLAttributes } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WrappedApp from '@/components/WrappedApp';
import { clearGithubCache } from '@/lib/github';
import { fetchWrappedStats } from '@/lib/wrapped';
import { makeStats } from '../../../tests/helpers';

vi.mock('@/lib/github', () => ({ clearGithubCache: vi.fn() }));
vi.mock('@/lib/wrapped', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/wrapped')>();
  return { ...actual, fetchWrappedStats: vi.fn() };
});
vi.mock('next/image', () => ({
  default: ({ alt, ...props }: ImgHTMLAttributes<HTMLImageElement>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={alt ?? ''} {...props} />
  ),
}));
vi.mock('next/dynamic', () => ({
  default: () =>
    function MockStoryView({ onClose }: { onClose: () => void }) {
      return (
        <div>
          story viewer mock
          <button onClick={onClose}>close story mock</button>
        </div>
      );
    },
}));
vi.mock('@/components/wrapped/Activity', () => ({
  default: () => <div>activity mock</div>,
}));
vi.mock('@/components/wrapped/Heatmap', () => ({
  default: () => <div>heatmap mock</div>,
}));
vi.mock('@/components/wrapped/RepoLists', () => ({
  default: () => <div>repo lists mock</div>,
}));

const fetchStats = vi.mocked(fetchWrappedStats);
const clearCache = vi.mocked(clearGithubCache);

describe('WrappedApp', () => {
  beforeEach(() => {
    fetchStats.mockReset();
    clearCache.mockReset();
  });

  it('renders the skeleton while loading, then the complete wrapped dashboard', async () => {
    let resolveStats: (value: ReturnType<typeof makeStats>) => void = () => {};
    fetchStats.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveStats = resolve;
        })
    );
    render(<WrappedApp />);
    expect(document.querySelectorAll('.skeleton').length).toBeGreaterThan(0);
    resolveStats(makeStats());
    expect(await screen.findByText('Octo Cat')).toBeInTheDocument();
    expect(
      screen.getByText(
        '@octocat · GitHub Wrapped · last 12 months · 5 yrs of contributions'
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText('+11 private contributions (hidden details)')
    ).toBeInTheDocument();
    expect(screen.getByText('Power Contributor')).toBeInTheDocument();
    expect(screen.getByText('1,234')).toBeInTheDocument();
    expect(screen.getByText('days with ≥1 contribution')).toBeInTheDocument();
    expect(screen.getByText('January 8')).toBeInTheDocument();
    expect(screen.getByText('activity mock')).toBeInTheDocument();
    expect(screen.getByText('heatmap mock')).toBeInTheDocument();
    expect(screen.getByText('repo lists mock')).toBeInTheDocument();
  });

  it('opens and closes stories', async () => {
    fetchStats.mockResolvedValue(makeStats());
    render(<WrappedApp />);
    fireEvent.click(
      await screen.findByRole('button', { name: /View stories/ })
    );
    expect(screen.getByText('story viewer mock')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'close story mock' }));
    expect(screen.queryByText('story viewer mock')).not.toBeInTheDocument();
  });

  it('uses login and empty-state fallbacks for missing names, best days, badges, and private counts', async () => {
    fetchStats.mockResolvedValue(
      makeStats({
        name: null,
        bestDay: null,
        badges: [],
        restrictedContributions: 0,
      })
    );
    render(<WrappedApp />);
    expect(
      await screen.findByRole('heading', { name: 'octocat' })
    ).toBeInTheDocument();
    expect(screen.queryByText(/private contributions/)).not.toBeInTheDocument();
    expect(screen.queryByText('Power Contributor')).not.toBeInTheDocument();
    expect(screen.getByText('no activity')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('refreshes statistics and clears the GitHub cache', async () => {
    fetchStats.mockResolvedValue(makeStats());
    render(<WrappedApp />);
    expect(await screen.findByText('Octo Cat')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Refresh/ }));
    expect(clearCache).toHaveBeenCalled();
    await waitFor(() => expect(fetchStats).toHaveBeenCalledTimes(2));
  });

  it('shows errors and retries successfully', async () => {
    fetchStats
      .mockRejectedValueOnce(new Error('wrapped failed'))
      .mockResolvedValueOnce(makeStats());
    render(<WrappedApp />);
    expect(await screen.findByText('wrapped failed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }));
    expect(clearCache).toHaveBeenCalled();
    expect(await screen.findByText('Octo Cat')).toBeInTheDocument();
    expect(fetchStats).toHaveBeenCalledTimes(2);
  });

  it('uses a generic message for non-Error failures', async () => {
    fetchStats.mockRejectedValue('bad rejection');
    render(<WrappedApp />);
    expect(await screen.findByText('Failed to load stats')).toBeInTheDocument();
  });
});
