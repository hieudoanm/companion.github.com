import { describe, expect, it } from 'vitest';

import {
  ownerRepositoriesUrl,
  profileOwnerFromPath,
  repoActionsUrl,
  repoCommitsUrl,
  repoFromPath,
  repoNameFromListPath,
} from '@/features/repo-tools/repo';

describe('repoFromPath', () => {
  it('parses owner/repo paths including subpages', () => {
    expect(repoFromPath('/hieudoanm/github.com')).toEqual({
      owner: 'hieudoanm',
      name: 'github.com',
    });
    expect(repoFromPath('/hieudoanm/monkey/tree/master/crates')).toEqual({
      owner: 'hieudoanm',
      name: 'monkey',
    });
    expect(repoFromPath('/some-org/some_repo')).toEqual({
      owner: 'some-org',
      name: 'some_repo',
    });
  });

  it('rejects profile and single-segment paths', () => {
    expect(repoFromPath('/hieudoanm')).toBeNull();
    expect(repoFromPath('/')).toBeNull();
    expect(repoFromPath('')).toBeNull();
  });

  it('rejects reserved product paths', () => {
    expect(repoFromPath('/settings/profile')).toBeNull();
    expect(repoFromPath('/marketplace/actions')).toBeNull();
    expect(repoFromPath('/topics/rust')).toBeNull();
    expect(repoFromPath('/orgs/github')).toBeNull();
    expect(repoFromPath('/login/oauth')).toBeNull();
  });

  it('rejects invalid owners and empty names', () => {
    expect(repoFromPath('/bad_owner/repo')).toBeNull();
    expect(repoFromPath('/-bad-/repo')).toBeNull();
    expect(repoFromPath('/owner/')).toBeNull();
    expect(repoFromPath('/owner//')).toBeNull();
  });
});

describe('url builders', () => {
  it('builds the repositories tab and actions URLs', () => {
    expect(ownerRepositoriesUrl('hieudoanm')).toBe(
      'https://github.com/hieudoanm?tab=repositories'
    );
    expect(repoActionsUrl({ owner: 'a', name: 'b' })).toBe(
      'https://github.com/a/b/actions'
    );
    expect(repoCommitsUrl({ owner: 'a', name: 'b' })).toBe(
      'https://github.com/a/b/commits'
    );
  });
});

describe('profileOwnerFromPath', () => {
  it('detects the profile repositories tab', () => {
    expect(profileOwnerFromPath('/hieudoanm', '?tab=repositories')).toBe(
      'hieudoanm'
    );
    expect(
      profileOwnerFromPath('/hieudoanm/', '?foo=1&tab=repositories&type=all')
    ).toBe('hieudoanm');
    expect(profileOwnerFromPath('/some-org', '?tab=repositories')).toBe(
      'some-org'
    );
  });

  it('detects the org repositories listing', () => {
    expect(profileOwnerFromPath('/orgs/github/repositories')).toBe('github');
    expect(profileOwnerFromPath('/orgs/some-org/repositories')).toBe(
      'some-org'
    );
  });

  it('rejects non-repository views', () => {
    expect(profileOwnerFromPath('/hieudoanm', '')).toBeNull();
    expect(profileOwnerFromPath('/hieudoanm', '?tab=stars')).toBeNull();
    expect(profileOwnerFromPath('/hieudoanm', '?tab=repositoriesx')).toBeNull();
    expect(profileOwnerFromPath('/settings', '?tab=repositories')).toBeNull();
    expect(profileOwnerFromPath('/a/b', '?tab=repositories')).toBeNull();
    expect(profileOwnerFromPath('/orgs/github', '')).toBeNull();
  });
});

describe('repoNameFromListPath', () => {
  it('extracts the repo name for the profile owner', () => {
    expect(repoNameFromListPath('/hieudoanm/github.com', 'hieudoanm')).toBe(
      'github.com'
    );
    expect(repoNameFromListPath('/HieudoAnm/Monkeys', 'hieudoanm')).toBe(
      'Monkeys'
    );
    expect(repoNameFromListPath('/org/repo_name-1.2', 'org')).toBe(
      'repo_name-1.2'
    );
  });

  it('rejects subpages, other owners, and invalid names', () => {
    expect(
      repoNameFromListPath('/hieudoanm/github.com/actions', 'hieudoanm')
    ).toBeNull();
    expect(repoNameFromListPath('/other/repo', 'hieudoanm')).toBeNull();
    expect(repoNameFromListPath('/hieudoanm/', 'hieudoanm')).toBeNull();
    expect(repoNameFromListPath('/hieudoanm/bad name', 'hieudoanm')).toBeNull();
    expect(repoNameFromListPath('/hieudoanm/a/b/c', 'hieudoanm')).toBeNull();
  });
});
