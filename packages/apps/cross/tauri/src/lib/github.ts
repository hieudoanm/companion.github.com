'use client';

const TOKEN_KEY = 'githubcompanion-gh-token';
const API = 'https://api.github.com';
const GRAPHQL = `${API}/graphql`;

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

const tokenListeners = new Set<() => void>();

function emitTokenChange() {
  cache.clear();
  tokenListeners.forEach((l) => l());
}

/** useSyncExternalStore subscription — fires on set/clear and cross-tab storage events. */
export function subscribeToken(onChange: () => void): () => void {
  tokenListeners.add(onChange);
  window.addEventListener('storage', onChange);
  return () => {
    tokenListeners.delete(onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token.trim());
  emitTokenChange();
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  emitTokenChange();
}

async function request<T>(
  url: string,
  token: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  if (res.status === 401) {
    clearToken();
    throw new Error('Token invalid or expired — re-enter it.');
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(
      `GitHub ${res.status}: ${body.slice(0, 200) || res.statusText}`
    );
  }
  if (res.status === 204) return null as T;
  const body = await res.text();
  if (!body.trim()) return null as T;
  return JSON.parse(body) as T;
}

export function ghRest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  if (!token) return Promise.reject(new Error('No GitHub token'));
  return request<T>(`${API}${path}`, token, init);
}

export function ghGraphql<T>(
  query: string,
  variables?: Record<string, unknown>
): Promise<T> {
  const token = getToken();
  if (!token) return Promise.reject(new Error('No GitHub token'));
  return request<T>(GRAPHQL, token, {
    method: 'POST',
    body: JSON.stringify({ query, variables }),
  });
}

// ---------------------------------------------------------------------------
// Response cache — GraphQL is rate-limited (5k/hr authenticated); identical
// queries within the TTL reuse the last response. Merges invalidate it.
// ---------------------------------------------------------------------------

const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { at: number; data: unknown }>();

export function ghGraphqlCached<T>(
  key: string,
  query: string,
  variables?: Record<string, unknown>,
  ttlMs = CACHE_TTL_MS
): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return Promise.resolve(hit.data as T);
  return ghGraphql<T>(query, variables).then((data) => {
    cache.set(key, { at: Date.now(), data });
    return data;
  });
}

export function clearGithubCache() {
  cache.clear();
}

/** Validate a token before storing it. */
export async function validateToken(token: string): Promise<string | null> {
  try {
    const res = await fetch(`${API}/user`, {
      headers: {
        Authorization: `Bearer ${token.trim()}`,
        Accept: 'application/vnd.github+json',
      },
    });
    if (res.ok) return null;
    if (res.status === 401)
      return 'Token rejected (401) — check it and try again.';
    return `GitHub returned ${res.status} — try again.`;
  } catch {
    return 'Network error — could not reach api.github.com.';
  }
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CheckState =
  | 'SUCCESS'
  | 'FAILURE'
  | 'ERROR'
  | 'PENDING'
  | 'EXPECTED'
  | 'ACTION_REQUIRED'
  | string;

export interface RepoNode {
  nameWithOwner: string;
  url: string;
  homepageUrl?: string | null;
  isPrivate: boolean;
  stargazerCount: number;
  forkCount: number;
  issues: { totalCount: number };
  pullRequests: { totalCount: number };
  defaultBranchRef: {
    target: { statusCheckRollup?: { state: CheckState } | null } | null;
  } | null;
}

export interface ViewerReposResponse {
  data?: {
    viewer: { repositories: { nodes: (RepoNode | null)[] } };
  };
  errors?: { message: string }[];
}

export interface PullNode {
  number: number;
  title: string;
  url: string;
  isDraft: boolean;
  mergeable: string; // MERGEABLE | CONFLICTING | UNKNOWN
  reviewDecision: string | null;
  updatedAt: string;
  author: { login: string } | null;
  repository: { nameWithOwner: string };
  headRefName: string;
  baseRefName: string;
  commits: {
    nodes: { commit: { statusCheckRollup?: { state: CheckState } | null } }[];
  };
}

export interface PullSearchResponse {
  data?: {
    viewer: { login: string };
    search: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: (PullNode | null)[];
    };
  };
  errors?: { message: string }[];
}

export interface IssueNode {
  number: number;
  title: string;
  url: string;
  state: string;
  updatedAt: string;
  author: { login: string } | null;
  repository: { nameWithOwner: string };
  comments: { totalCount: number };
  labels: { nodes: ({ name: string; color: string } | null)[] };
}

export interface IssueSearchResponse {
  data?: {
    viewer: { login: string };
    search: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: (IssueNode | null)[];
    };
  };
  errors?: { message: string }[];
}

export function checkStateOf(node: {
  commits?: {
    nodes: { commit: { statusCheckRollup?: { state: CheckState } | null } }[];
  };
  defaultBranchRef?: {
    target: { statusCheckRollup?: { state: CheckState } | null } | null;
  } | null;
}): CheckState | null {
  if (node.commits) {
    const last = node.commits.nodes[node.commits.nodes.length - 1];
    return last?.commit.statusCheckRollup?.state ?? null;
  }
  return node.defaultBranchRef?.target?.statusCheckRollup?.state ?? null;
}
