import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GitHubGate from '@/components/GitHubGate';
import { getToken, setToken } from '@/lib/github';

const response = (ok: boolean, status = 200) => ({ ok, status }) as Response;

describe('GitHubGate', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  it('renders children immediately when a token already exists', () => {
    setToken('existing');
    render(
      <GitHubGate>
        <div>protected content</div>
      </GitHubGate>
    );
    expect(screen.getByText('protected content')).toBeInTheDocument();
    expect(screen.queryByText('GitHub token required')).not.toBeInTheDocument();
  });

  it('shows the blocking token form when no token exists', () => {
    render(
      <GitHubGate>
        <div>protected content</div>
      </GitHubGate>
    );
    expect(screen.getByText('GitHub token required')).toBeInTheDocument();
    expect(screen.queryByText('protected content')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save token' })).toBeDisabled();
  });

  it('validates and stores a good token, then reveals children', async () => {
    vi.mocked(fetch).mockResolvedValue(response(true));
    render(
      <GitHubGate>
        <div>protected content</div>
      </GitHubGate>
    );
    fireEvent.change(screen.getByPlaceholderText('ghp_… / github_pat_…'), {
      target: { value: ' good-token ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save token' }));
    expect(screen.getByRole('button', { name: 'Checking…' })).toBeDisabled();
    await waitFor(() =>
      expect(screen.getByText('protected content')).toBeInTheDocument()
    );
    expect(getToken()).toBe('good-token');
    expect(fetch).toHaveBeenCalledWith(
      'https://api.github.com/user',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer good-token',
        }),
      })
    );
  });

  it('shows validation errors and keeps the form visible', async () => {
    vi.mocked(fetch).mockResolvedValue(response(false, 401));
    render(
      <GitHubGate>
        <div>protected content</div>
      </GitHubGate>
    );
    fireEvent.change(screen.getByPlaceholderText('ghp_… / github_pat_…'), {
      target: { value: 'bad-token' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save token' }));
    expect(
      await screen.findByText(/Token rejected \(401\)/)
    ).toBeInTheDocument();
    expect(screen.queryByText('protected content')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save token' })).toBeEnabled();
    expect(getToken()).toBeNull();
  });

  it('does nothing when whitespace-only input is submitted', async () => {
    render(
      <GitHubGate>
        <div>protected content</div>
      </GitHubGate>
    );
    const input = screen.getByPlaceholderText('ghp_… / github_pat_…');
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.submit(input.closest('form')!);
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByText('GitHub token required')).toBeInTheDocument();
  });
});
