import { badgeMeta, pickRun, stateFromRun, workflowRunsUrl } from './lib/ci';
import type { CiState, WorkflowRun } from './lib/ci';
import { kvGet, kvSet } from './lib/kv';
import { githubUrlFromAnchor, isGitHubUrl } from './lib/links';
import {
  ownerRepositoriesUrl,
  profileOwnerFromPath,
  repoActionsUrl,
  repoFromPath,
  repoNameFromListPath,
} from './lib/repo';
import type { RepoRef } from './lib/repo';
import { isEnabled } from './lib/settings';
import { createLogger } from './utils/log';

const log = createLogger('content');

const hasModifier = (event: MouseEvent): boolean =>
  event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

const intercept = (event: MouseEvent): void => {
  if (event.button !== 0 || event.defaultPrevented || hasModifier(event)) {
    return;
  }
  // Already on a GitHub page — internal navigation stays in the same tab.
  if (isGitHubUrl(location.href)) {
    return;
  }
  const target = event.target;
  if (!(target instanceof Element)) {
    return;
  }
  const anchor = target.closest('a[href]');
  if (!(anchor instanceof HTMLAnchorElement)) {
    return;
  }
  // Already opens in a new tab natively — leave it alone.
  if (anchor.target === '_blank') {
    return;
  }
  const url = githubUrlFromAnchor(anchor);
  if (!url) {
    return;
  }
  event.preventDefault();
  window.open(url, '_blank', 'noopener,noreferrer');
  log.info('opened in new tab:', url);
};

const VISIBILITY = new Set(['Public', 'Private']);
const WRAP_ATTR = 'data-ghc-repo-tools';
const CI_TTL_MS = 5 * 60 * 1000;

const findVisibilityBadge = (): Element | null => {
  const root: ParentNode =
    document.getElementById('repository-container-header') ?? document;
  for (const el of root.querySelectorAll('.Label')) {
    if (VISIBILITY.has(el.textContent?.trim() ?? '')) {
      return el;
    }
  }
  return null;
};

// Best-effort read of the branch shown in the repo header's ref picker.
const displayedBranch = (): string | null => {
  const el = document.getElementById('ref-picker-repos-header-ref-selector');
  const text = el?.textContent?.trim() ?? '';
  return /^[\w./-]{1,100}$/.test(text) ? text : null;
};

const setPill = (pill: HTMLElement, state: CiState): void => {
  const meta = badgeMeta(state);
  pill.textContent = `CI ${meta.label}`;
  pill.style.background = meta.color;
};

const fetchCiState = async (
  ref: RepoRef,
  branch?: string | null
): Promise<CiState> => {
  const cacheKey = `ci:${ref.owner}/${ref.name}${branch ? `:${branch}` : ''}`;
  const cached = (await kvGet(cacheKey)) as
    { ts?: number; state?: CiState } | undefined;
  if (cached?.state && Date.now() - (cached.ts ?? 0) < CI_TTL_MS) {
    return cached.state;
  }
  const res = await fetch(workflowRunsUrl(ref), {
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!res.ok) {
    throw new Error(`api ${res.status}`);
  }
  const data = (await res.json()) as { workflow_runs?: WorkflowRun[] };
  const run = pickRun(data.workflow_runs ?? [], branch);
  const state = run ? stateFromRun(run) : 'none';
  void kvSet(cacheKey, { ts: Date.now(), state });
  return state;
};

const updateCiBadge = async (
  ref: RepoRef,
  pill: HTMLElement
): Promise<void> => {
  let state: CiState;
  try {
    state = await fetchCiState(ref, displayedBranch());
  } catch (err) {
    log.warn('ci lookup failed', err);
    return;
  }
  if (state === 'none') {
    pill.closest('a')?.remove();
    return;
  }
  setPill(pill, state);
};

const enhanceRepoPage = (): void => {
  const ref = repoFromPath(location.pathname);
  if (!ref) {
    return;
  }
  const badge = findVisibilityBadge();
  if (!badge) {
    return;
  }

  const existing = badge.parentElement?.querySelector(`[${WRAP_ATTR}]`);
  if (existing instanceof HTMLElement) {
    return;
  }

  const wrap = document.createElement('span');
  wrap.setAttribute(WRAP_ATTR, '');
  wrap.style.cssText =
    'display:inline-flex;align-items:center;gap:8px;margin-left:8px;vertical-align:middle;';

  const reposLink = document.createElement('a');
  reposLink.href = ownerRepositoriesUrl(ref.owner);
  reposLink.textContent = 'Repositories';
  reposLink.title = `${ref.owner} repositories`;
  reposLink.className = 'Link--secondary';
  reposLink.style.cssText = 'font-size:12px;text-decoration:none;';

  const ciLink = document.createElement('a');
  ciLink.href = repoActionsUrl(ref);
  ciLink.title = 'GitHub Actions';

  const pill = document.createElement('span');
  pill.style.cssText =
    'display:inline-block;padding:1px 9px;border-radius:10px;font-size:11px;font-weight:600;line-height:18px;color:#fff;background:#59636e;';
  setPill(pill, 'unknown');
  ciLink.appendChild(pill);

  wrap.append(reposLink, ciLink);
  badge.insertAdjacentElement('afterend', wrap);
  void updateCiBadge(ref, pill);
};

const LIST_ATTR = 'data-ghc-ci';

const STAR_SVG =
  '<svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M8 .25l1.8 3.7 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4L2.2 4.55l4-.6z"/></svg>';
const FORK_SVG =
  '<svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><circle cx="4" cy="3" r="1.8"/><circle cx="12" cy="3" r="1.8"/><circle cx="8" cy="13" r="1.8"/><path d="M4 4.8v2.4a3.2 3.2 0 0 0 3.2 3.2h1.6A3.2 3.2 0 0 0 12 7.2V4.8" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';

const countFrom = (row: ParentNode, suffix: string): string | null => {
  const link = row.querySelector(`a[href$="${suffix}"]`);
  const match = link?.textContent?.match(/[\d][\d.,]*[kKmM]?/);
  return match ? match[0] : null;
};

// Climb from the repo-name link to the row that also holds the
// stargazers/forks links, then read their counts from the DOM.
const repoCounts = (
  anchor: HTMLAnchorElement
): { stars: string | null; forks: string | null } => {
  let row: HTMLElement | null = anchor.parentElement;
  for (let i = 0; i < 8 && row; i++) {
    if (row.querySelector('a[href$="/stargazers"]')) {
      break;
    }
    row = row.parentElement;
  }
  if (!row) {
    return { stars: null, forks: null };
  }
  return {
    stars: countFrom(row, '/stargazers'),
    forks: countFrom(row, '/forks'),
  };
};

const enhanceProfileRepos = (): void => {
  const owner = profileOwnerFromPath(location.pathname, location.search);
  if (!owner) {
    return;
  }
  for (const anchor of document.querySelectorAll<HTMLAnchorElement>(
    'a[href]'
  )) {
    if (anchor.dataset.ghcCi) {
      continue;
    }
    let path: string;
    try {
      path = new URL(anchor.href, location.origin).pathname;
    } catch {
      continue;
    }
    const name = repoNameFromListPath(path, owner);
    if (!name) {
      continue;
    }
    anchor.dataset.ghcCi = '1';

    const wrap = document.createElement('span');
    wrap.style.cssText =
      'display:inline-flex;align-items:center;gap:6px;margin-left:8px;' +
      'vertical-align:middle;white-space:nowrap;';

    const pill = document.createElement('a');
    pill.href = `/${owner}/${name}/actions`;
    pill.setAttribute(LIST_ATTR, '');
    pill.title = 'GitHub Actions';
    pill.style.cssText =
      'display:inline-block;padding:1px 9px;border-radius:10px;' +
      'font-size:11px;font-weight:600;line-height:18px;color:#fff;' +
      'background:#59636e;text-decoration:none;vertical-align:middle;';
    pill.textContent = 'CI …';
    wrap.appendChild(pill);

    const { stars, forks } = repoCounts(anchor);
    if (stars !== null || forks !== null) {
      const meta = document.createElement('span');
      meta.style.cssText =
        'display:inline-flex;align-items:center;gap:6px;' +
        'color:var(--fgColor-muted,#59636e);font-size:11px;line-height:18px;';
      const countLink = (href: string, icon: string, text: string) => {
        const a = document.createElement('a');
        a.href = href;
        a.style.cssText =
          'display:inline-flex;align-items:center;gap:3px;' +
          'color:inherit;text-decoration:none;';
        a.innerHTML = `${icon}<span>${text}</span>`;
        return a;
      };
      if (stars !== null) {
        meta.appendChild(
          countLink(`/${owner}/${name}/stargazers`, STAR_SVG, stars)
        );
      }
      if (forks !== null) {
        meta.appendChild(countLink(`/${owner}/${name}/forks`, FORK_SVG, forks));
      }
      wrap.appendChild(meta);
    }

    anchor.insertAdjacentElement('afterend', wrap);

    const ref: RepoRef = { owner, name };
    void fetchCiState(ref)
      .then((state) => setPill(pill, state))
      .catch((err) => log.warn('ci lookup failed', err));
  }
};

const onPageReady = (): void => {
  enhanceRepoPage();
  enhanceProfileRepos();
};

const boot = async (): Promise<void> => {
  if (!(await isEnabled())) {
    return;
  }
  document.addEventListener('click', intercept, true);
  onPageReady();
  window.addEventListener('pageshow', onPageReady);
  // GitHub navigates via Turbo — the content script survives, the DOM does not.
  document.addEventListener('turbo:load', onPageReady);
  let timer: number | undefined;
  new MutationObserver(() => {
    if (timer !== undefined) {
      return;
    }
    timer = window.setTimeout(() => {
      timer = undefined;
      enhanceProfileRepos();
    }, 400);
  }).observe(document.body, { childList: true, subtree: true });
};

void boot();
