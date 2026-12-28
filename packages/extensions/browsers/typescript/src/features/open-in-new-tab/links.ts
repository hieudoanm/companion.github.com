const GITHUB_HOST =
  /(^|\.)(github\.com|githubusercontent\.com|githubassets\.com|githubcopilot\.com)$/;
const GITHUB_WIDGET_HOST =
  /(^|\.)(github\.com|github\.io|githubusercontent\.com)$/;

const parseHttpUrl = (url: string): URL | null => {
  try {
    const parsed = new URL(url, 'https://example.com');
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

export const isGitHubUrl = (url: string): boolean => {
  const parsed = parseHttpUrl(url);
  return parsed ? GITHUB_HOST.test(parsed.hostname) : false;
};

// The floating widget is part of the GitHub browsing surface: keep it off
// unrelated websites while still allowing click interception there.
export const isGitHubWidgetUrl = (url: string): boolean => {
  const parsed = parseHttpUrl(url);
  return parsed ? GITHUB_WIDGET_HOST.test(parsed.hostname) : false;
};

export const githubUrlFromAnchor = (
  anchor: HTMLAnchorElement | null
): string | null => {
  if (!anchor || !anchor.href) {
    return null;
  }
  return isGitHubUrl(anchor.href) ? anchor.href : null;
};
