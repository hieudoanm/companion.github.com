import { describe, expect, it } from 'vitest';

import {
  ownerRepositoriesUrl,
  repoActionsUrl,
  repoCommitsUrl,
  repoFromPath,
} from './repo';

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
