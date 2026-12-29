import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkStateOf,
  clearGithubCache,
  clearToken,
  getToken,
  ghGraphql,
  ghGraphqlCached,
  ghRest,
  setToken,
  subscribeToken,
  validateToken,
} from '@/lib/github';

const response = (
  body: unknown,
  init: {
    ok?: boolean;
    status?: number;
    statusText?: string;
    textError?: boolean;
  } = {}
) =>
  ({
    ok: init.ok ?? true,
    status: init.status ?? 200,
    statusText: init.statusText ?? 'OK',
    json: vi.fn().mockResolvedValue(body),
    text: init.textError
      ? vi.fn().mockRejectedValue(new Error('no body'))
      : vi
          .fn()
          .mockResolvedValue(
            typeof body === 'string' ? body : JSON.stringify(body)
          ),
  }) as unknown as Response;

const fetchMock = () => {
  const mock = vi.fn();
  vi.stubGlobal('fetch', mock);
  return mock;
};

describe('token storage', () => {
  beforeEach(() => clearGithubCache());

  it('sets, trims, reads, clears, and notifies token listeners', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToken(listener);
    setToken('  token-1  ');
    expect(getToken()).toBe('token-1');
    expect(listener).toHaveBeenCalledTimes(1);
    clearToken();
    expect(getToken()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    setToken('token-2');
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('subscribes to cross-tab storage events and unsubscribes cleanly', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToken(listener);
    window.dispatchEvent(new StorageEvent('storage'));
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    window.dispatchEvent(new StorageEvent('storage'));
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('REST and GraphQL requests', () => {
  beforeEach(() => {
    clearGithubCache();
    setToken('secret');
  });

  it('rejects without a token', async () => {
    clearToken();
    await expect(ghRest('/user')).rejects.toThrow('No GitHub token');
    await expect(ghGraphql('query')).rejects.toThrow('No GitHub token');
  });

  it('sends REST requests with GitHub headers and JSON content type for bodies', async () => {
    const mock = fetchMock().mockResolvedValue(response({ ok: true }));
    const result = await ghRest<{ ok: boolean }>('/test', {
      method: 'PUT',
      body: '{}',
      headers: { 'X-Test': 'yes' },
    });
    expect(result).toEqual({ ok: true });
    expect(mock).toHaveBeenCalledWith(
      'https://api.github.com/test',
      expect.objectContaining({
        method: 'PUT',
        headers: expect.objectContaining({
          Authorization: 'Bearer secret',
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'Content-Type': 'application/json',
          'X-Test': 'yes',
        }),
      })
    );
  });

  it('posts GraphQL queries with variables', async () => {
    const mock = fetchMock().mockResolvedValue(
      response({ data: { ok: true } })
    );
    await ghGraphql('query Q($x: Int)', { x: 1 });
    const [, init] = mock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      query: 'query Q($x: Int)',
      variables: { x: 1 },
    });
  });

  it('returns null for empty successful REST responses', async () => {
    fetchMock().mockResolvedValue(response('', { status: 204 }));
    await expect(
      ghRest<null>('/repos/me/repo/actions/artifacts/1', { method: 'DELETE' })
    ).resolves.toBeNull();
  });

  it('clears invalid tokens on 401 responses', async () => {
    fetchMock().mockResolvedValue(response('', { ok: false, status: 401 }));
    await expect(ghRest('/user')).rejects.toThrow('Token invalid or expired');
    expect(getToken()).toBeNull();
  });

  it('includes a response body excerpt in non-OK errors', async () => {
    fetchMock().mockResolvedValue(
      response('validation failed', { ok: false, status: 422 })
    );
    await expect(ghRest('/x')).rejects.toThrow('GitHub 422: validation failed');
  });

  it('falls back to statusText when the error body cannot be read', async () => {
    fetchMock().mockResolvedValue(
      response('', {
        ok: false,
        status: 500,
        statusText: 'Server exploded',
        textError: true,
      })
    );
    await expect(ghRest('/x')).rejects.toThrow('GitHub 500: Server exploded');
  });
});

describe('GraphQL cache', () => {
  beforeEach(() => {
    vi.useRealTimers();
    clearGithubCache();
    setToken('secret');
  });

  it('serves identical keys from cache within the TTL', async () => {
    const mock = fetchMock().mockResolvedValue(response({ data: 1 }));
    await expect(ghGraphqlCached('k', 'query')).resolves.toEqual({ data: 1 });
    await expect(ghGraphqlCached('k', 'query')).resolves.toEqual({ data: 1 });
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it('refetches after the TTL and honors key separation', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2025-01-01T00:00:00Z'));
    const mock = fetchMock().mockResolvedValue(response({ data: 1 }));
    await ghGraphqlCached('a', 'query', undefined, 1000);
    await ghGraphqlCached('b', 'query', undefined, 1000);
    vi.setSystemTime(new Date('2025-01-01T00:00:02Z'));
    await ghGraphqlCached('a', 'query', undefined, 1000);
    expect(mock).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it('clears cache entries explicitly and when token changes', async () => {
    const mock = fetchMock().mockResolvedValue(response({ data: 1 }));
    await ghGraphqlCached('k', 'query');
    clearGithubCache();
    await ghGraphqlCached('k', 'query');
    expect(mock).toHaveBeenCalledTimes(2);
    await ghGraphqlCached('k2', 'query');
    setToken('next');
    await ghGraphqlCached('k2', 'query');
    expect(mock).toHaveBeenCalledTimes(4);
  });
});

describe('validateToken', () => {
  it('accepts valid tokens', async () => {
    const mock = fetchMock().mockResolvedValue(response({}, { ok: true }));
    await expect(validateToken(' token ')).resolves.toBeNull();
    expect(mock).toHaveBeenCalledWith(
      'https://api.github.com/user',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer token' }),
      })
    );
  });

  it('reports rejected, unexpected, and network failures', async () => {
    fetchMock()
      .mockResolvedValueOnce(response({}, { ok: false, status: 401 }))
      .mockResolvedValueOnce(response({}, { ok: false, status: 403 }))
      .mockRejectedValueOnce(new Error('offline'));
    await expect(validateToken('x')).resolves.toContain('Token rejected (401)');
    await expect(validateToken('x')).resolves.toBe(
      'GitHub returned 403 — try again.'
    );
    await expect(validateToken('x')).resolves.toContain('Network error');
  });
});

describe('checkStateOf', () => {
  it('uses the final commit rollup for pull requests', () => {
    expect(
      checkStateOf({
        commits: {
          nodes: [
            { commit: { statusCheckRollup: { state: 'FAILURE' } } },
            { commit: { statusCheckRollup: { state: 'SUCCESS' } } },
          ],
        },
      })
    ).toBe('SUCCESS');
  });

  it('uses default branch state for repositories and handles missing data', () => {
    expect(
      checkStateOf({
        defaultBranchRef: {
          target: { statusCheckRollup: { state: 'PENDING' } },
        },
      })
    ).toBe('PENDING');
    expect(checkStateOf({ commits: { nodes: [] } })).toBeNull();
    expect(checkStateOf({ defaultBranchRef: null })).toBeNull();
  });
});
