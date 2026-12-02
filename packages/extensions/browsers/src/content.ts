import { badgeMeta, pickRun, stateFromRun, workflowRunsUrl } from './lib/ci';
import type { CiState, WorkflowRun } from './lib/ci';
import { kvGet, kvSet } from './lib/kv';
import { githubUrlFromAnchor, isGitHubUrl } from './lib/links';
import { ownerRepositoriesUrl, repoActionsUrl, repoFromPath } from './lib/repo';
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

const updateCiBadge = async (
  ref: RepoRef,
  pill: HTMLElement
): Promise<void> => {
  const cacheKey = `ci:${ref.owner}/${ref.name}`;
  let state: CiState = 'unknown';
  try {
    const cached = (await kvGet(cacheKey)) as
      { ts?: number; state?: CiState } | undefined;
    if (cached?.state && Date.now() - (cached.ts ?? 0) < CI_TTL_MS) {
      state = cached.state;
    } else {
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
      const run = pickRun(data.workflow_runs ?? [], displayedBranch());
      state = run ? stateFromRun(run) : 'none';
      void kvSet(cacheKey, { ts: Date.now(), state });
    }
  } catch (err) {
    log.warn('ci lookup failed', err);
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

const boot = async (): Promise<void> => {
  if (!(await isEnabled())) {
    return;
  }
  document.addEventListener('click', intercept, true);
  enhanceRepoPage();
  window.addEventListener('pageshow', enhanceRepoPage);
};

void boot();
