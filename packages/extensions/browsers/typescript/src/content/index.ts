import {
  badgeMeta,
  pickRun,
  stateFromRun,
  workflowRunsUrl,
} from '@/features/repo-tools/ci';
import type { CiState, WorkflowRun } from '@/features/repo-tools/ci';
import { kvGet, kvSet } from '@/shared/kv';
import {
  githubUrlFromAnchor,
  isGitHubUrl,
  isGitHubWidgetUrl,
} from '@/features/open-in-new-tab/links';
import {
  ownerRepositoriesUrl,
  profileOwnerFromPath,
  repoActionsUrl,
  repoFromPath,
  repoNameFromListPath,
} from '@/features/repo-tools/repo';
import type { RepoRef } from '@/features/repo-tools/repo';
import { isEnabled, onEnabledChanged, setEnabled } from '@/settings/storage';
import { createLogger } from '@/shared/logger';
import { mountFloatingWidget } from '@/features/floating-widget/widget';
import type {
  FloatingWidgetController,
  FloatingWidgetSettings,
} from '@/features/floating-widget/widget';

const log = createLogger('content');
const showGitHubUi = (): boolean => isGitHubWidgetUrl(location.href);

let enabled = true;
let widget: FloatingWidgetController | null = null;

const hasModifier = (event: MouseEvent): boolean =>
  event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

const intercept = (event: MouseEvent): void => {
  if (!enabled) {
    return;
  }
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
const PROFILE_WRAP_ATTR = 'data-ghc-ci-wrap';
// Successful lookups are cached for 30 min; failures (e.g. rate limiting)
// for 5 min so repeated page views don't keep hitting the API.
const CI_TTL_MS = 30 * 60 * 1000;
const CI_ERROR_TTL_MS = 5 * 60 * 1000;

interface CiCacheEntry {
  ts?: number;
  state?: CiState;
  etag?: string;
  failed?: boolean;
}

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

export const fetchCiState = async (
  ref: RepoRef,
  branch?: string | null
): Promise<CiState> => {
  const cacheKey = `ci:${ref.owner}/${ref.name}${branch ? `:${branch}` : ''}`;
  const cached = (await kvGet(cacheKey)) as CiCacheEntry | undefined;
  const ttl = cached?.failed ? CI_ERROR_TTL_MS : CI_TTL_MS;
  if (cached?.state && Date.now() - (cached.ts ?? 0) < ttl) {
    return cached.state;
  }
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  // Conditional request: a 304 doesn't count against the API rate limit.
  if (cached?.etag) {
    headers['If-None-Match'] = cached.etag;
  }
  let res: Response;
  try {
    res = await fetch(workflowRunsUrl(ref), { headers });
  } catch (err) {
    log.warn('ci lookup failed', err);
    await kvSet(cacheKey, {
      ts: Date.now(),
      state: 'unknown',
      failed: true,
    });
    return 'unknown';
  }
  if (res.status === 304 && cached?.state) {
    await kvSet(cacheKey, { ...cached, ts: Date.now(), failed: false });
    return cached.state;
  }
  if (!res.ok) {
    await kvSet(cacheKey, {
      ts: Date.now(),
      state: 'unknown',
      failed: true,
    });
    return 'unknown';
  }
  const data = (await res.json()) as { workflow_runs?: WorkflowRun[] };
  const run = pickRun(data.workflow_runs ?? [], branch);
  const state = run ? stateFromRun(run) : 'none';
  await kvSet(cacheKey, {
    ts: Date.now(),
    state,
    etag: res.headers.get('ETag') ?? undefined,
    failed: false,
  });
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
    wrap.setAttribute(PROFILE_WRAP_ATTR, '');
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

    anchor.insertAdjacentElement('afterend', wrap);

    const ref: RepoRef = { owner, name };
    void fetchCiState(ref)
      .then((state) => setPill(pill, state))
      .catch((err) => log.warn('ci lookup failed', err));
  }
};

const removeRepoEnhancements = (): void => {
  for (const el of document.querySelectorAll(
    `[${WRAP_ATTR}], [${PROFILE_WRAP_ATTR}]`
  )) {
    el.remove();
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-ghc-ci]')) {
    delete el.dataset.ghcCi;
  }
};

const onPageReady = (): void => {
  if (!enabled || !showGitHubUi()) {
    return;
  }
  enhanceRepoPage();
  enhanceProfileRepos();
};

const applyEnabledState = (value: boolean, announce = false): void => {
  enabled = value;
  widget?.updateSettings({ enabled });
  if (enabled) {
    onPageReady();
  } else {
    removeRepoEnhancements();
  }
  if (announce) {
    widget?.setStatus(
      enabled
        ? 'GitHub links open in new tabs; repo badges on.'
        : 'Disabled — links behave normally.'
    );
  }
};

const updateWidgetSetting = (
  key: keyof FloatingWidgetSettings,
  value: boolean
): void => {
  if (key !== 'enabled') {
    return;
  }
  applyEnabledState(value, true);
  void setEnabled(value);
};

const boot = async (): Promise<void> => {
  enabled = await isEnabled();
  widget = showGitHubUi()
    ? mountFloatingWidget({ updateSetting: updateWidgetSetting }, { enabled })
    : null;

  document.addEventListener('click', intercept, true);
  if (enabled) {
    onPageReady();
  }
  if (showGitHubUi()) {
    window.addEventListener('pageshow', onPageReady);
    // GitHub navigates via Turbo — the content script survives, the DOM does not.
    document.addEventListener('turbo:load', onPageReady);
  }
  onEnabledChanged((value) => applyEnabledState(value, true));

  if (showGitHubUi()) {
    let timer: number | undefined;
    new MutationObserver(() => {
      if (!enabled || !showGitHubUi() || timer !== undefined) {
        return;
      }
      timer = window.setTimeout(() => {
        timer = undefined;
        enhanceProfileRepos();
      }, 400);
    }).observe(document.body, { childList: true, subtree: true });
  }
};

void boot();
