const GITHUB_HOST =
  /(^|\.)(github\.com|githubusercontent\.com|githubassets\.com|githubcopilot\.com)$/;

export const isGitHubUrl = (url: string): boolean => {
  try {
    const parsed = new URL(url, 'https://example.com');
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    return GITHUB_HOST.test(parsed.hostname);
  } catch {
    return false;
  }
};

export const githubUrlFromAnchor = (
  anchor: HTMLAnchorElement | null
): string | null => {
  if (!anchor || !anchor.href) {
    return null;
  }
  return isGitHubUrl(anchor.href) ? anchor.href : null;
};
