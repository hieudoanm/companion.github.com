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

export const repoActionsUrl = (ref: RepoRef): string =>
  `https://github.com/${ref.owner}/${ref.name}/actions`;

export const repoCommitsUrl = (ref: RepoRef): string =>
  `https://github.com/${ref.owner}/${ref.name}/commits`;
