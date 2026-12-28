export interface RepoRef {
  owner: string;
  name: string;
}

// Top-level github.com paths that are product surfaces, not user/org profiles.
const RESERVED_OWNERS = new Set([
  'about',
  'apps',
  'collections',
  'copilot',
  'customer-stories',
  'dashboard',
  'enterprise',
  'explore',
  'features',
  'login',
  'logout',
  'marketplace',
  'new',
  'nonprofit',
  'notifications',
  'orgs',
  'organizations',
  'pages',
  'pricing',
  'readme',
  'search',
  'security',
  'settings',
  'signup',
  'site',
  'sponsors',
  'team',
  'topics',
  'trending',
  'users',
]);

// GitHub logins: alphanumeric + hyphens, cannot start/end with a hyphen.
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38}[A-Za-z0-9])?$/;

/**
 * Extract `{owner, name}` from a github.com pathname like
 * `/hieudoanm/github.com` or `/hieudoanm/github.com/tree/master`. Returns null
 * for profile pages, reserved product paths, and non-repo URLs.
 */
export const repoFromPath = (pathname: string): RepoRef | null => {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length < 2) {
    return null;
  }
  const [owner, name] = segments;
  if (RESERVED_OWNERS.has(owner.toLowerCase()) || !LOGIN.test(owner)) {
    return null;
  }
  if (!name || name === '.' || name === '..') {
    return null;
  }
  return { owner, name };
};

export const ownerRepositoriesUrl = (owner: string): string =>
  `https://github.com/${owner}?tab=repositories`;

// Repo names allow dots/underscores/hyphens (owner logins do not allow dots).
const REPO_NAME = /^[A-Za-z0-9_.-]{1,100}$/;

/**
 * Owner shown on a profile repositories tab: `/{owner}?tab=repositories`,
 * or the org listing `/orgs/{org}/repositories`. Returns null elsewhere.
 */
export const profileOwnerFromPath = (
  pathname: string,
  search = ''
): string | null => {
  const segments = pathname.split('/').filter(Boolean);
  if (
    segments.length === 3 &&
    segments[0] === 'orgs' &&
    segments[2] === 'repositories' &&
    LOGIN.test(segments[1])
  ) {
    return segments[1];
  }
  if (segments.length !== 1 || !/[?&]tab=repositories\b/.test(search)) {
    return null;
  }
  const [owner] = segments;
  if (RESERVED_OWNERS.has(owner.toLowerCase()) || !LOGIN.test(owner)) {
    return null;
  }
  return owner;
};

/**
 * Repo name from a profile-list anchor path like `/{owner}/{name}` —
 * exactly two segments, name matching GitHub's repo-name charset.
 */
export const repoNameFromListPath = (
  pathname: string,
  owner: string
): string | null => {
  const prefix = `/${owner}/`;
  if (!pathname.toLowerCase().startsWith(prefix.toLowerCase())) {
    return null;
  }
  const rest = pathname.slice(prefix.length);
  if (rest.includes('/') || !REPO_NAME.test(rest)) {
    return null;
  }
  return rest;
};

export const repoActionsUrl = (ref: RepoRef): string =>
  `https://github.com/${ref.owner}/${ref.name}/actions`;

export const repoCommitsUrl = (ref: RepoRef): string =>
  `https://github.com/${ref.owner}/${ref.name}/commits`;
