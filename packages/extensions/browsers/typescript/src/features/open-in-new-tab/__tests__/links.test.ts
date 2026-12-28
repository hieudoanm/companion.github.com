import { describe, expect, it } from 'vitest';

import {
  githubUrlFromAnchor,
  isGitHubUrl,
  isGitHubWidgetUrl,
} from '@/features/open-in-new-tab/links';

describe('isGitHubUrl', () => {
  it('accepts github.com and subdomains', () => {
    expect(isGitHubUrl('https://github.com/hieudoanm')).toBe(true);
    expect(isGitHubUrl('https://www.github.com/hieudoanm/github.com')).toBe(
      true
    );
    expect(isGitHubUrl('https://gist.github.com/u/abc123')).toBe(true);
    expect(isGitHubUrl('https://raw.githubusercontent.com/a/b/main/x.ts')).toBe(
      true
    );
  });

  it('rejects lookalike hosts', () => {
    expect(isGitHubUrl('https://notgithub.com/x')).toBe(false);
    expect(isGitHubUrl('https://github.com.evil.example/x')).toBe(false);
    expect(isGitHubUrl('https://example.com/github.com')).toBe(false);
  });

  it('rejects non-http schemes and garbage', () => {
    expect(isGitHubUrl('javascript:alert(1)')).toBe(false);
    expect(isGitHubUrl('mailto:a@github.com')).toBe(false);
    expect(isGitHubUrl('not a url')).toBe(false);
  });
});

describe('isGitHubWidgetUrl', () => {
  it('accepts github.com, github.io, and githubusercontent.com hosts', () => {
    expect(isGitHubWidgetUrl('https://github.com/hieudoanm')).toBe(true);
    expect(isGitHubWidgetUrl('https://gist.github.com/u/abc123')).toBe(true);
    expect(isGitHubWidgetUrl('https://github.io/')).toBe(true);
    expect(isGitHubWidgetUrl('https://hieudoanm.github.io/project/')).toBe(
      true
    );
    expect(isGitHubWidgetUrl('https://githubusercontent.com/')).toBe(true);
    expect(
      isGitHubWidgetUrl('https://raw.githubusercontent.com/a/b/main/x.ts')
    ).toBe(true);
  });

  it('rejects unrelated and lookalike widget hosts', () => {
    expect(isGitHubWidgetUrl('https://example.com/')).toBe(false);
    expect(isGitHubWidgetUrl('https://githubassets.com/')).toBe(false);
    expect(isGitHubWidgetUrl('https://githubcopilot.com/')).toBe(false);
    expect(isGitHubWidgetUrl('https://github.com.evil.example/')).toBe(false);
    expect(isGitHubWidgetUrl('https://notgithubusercontent.com/')).toBe(false);
    expect(isGitHubWidgetUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('githubUrlFromAnchor', () => {
  it('returns the href for github links', () => {
    const a = document.createElement('a');
    a.href = 'https://github.com/hieudoanm';
    expect(githubUrlFromAnchor(a)).toBe('https://github.com/hieudoanm');
  });

  it('returns null for other links and missing anchors', () => {
    const a = document.createElement('a');
    a.href = 'https://example.com';
    expect(githubUrlFromAnchor(a)).toBeNull();
    expect(githubUrlFromAnchor(null)).toBeNull();
  });
});
