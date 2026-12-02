import { githubUrlFromAnchor } from './lib/links';
import { isEnabled } from './lib/settings';
import { createLogger } from './utils/log';

const log = createLogger('content');

const hasModifier = (event: MouseEvent): boolean =>
  event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

const intercept = (event: MouseEvent): void => {
  if (event.button !== 0 || event.defaultPrevented || hasModifier(event)) {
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

const boot = async (): Promise<void> => {
  if (!(await isEnabled())) {
    return;
  }
  document.addEventListener('click', intercept, true);
};

void boot();
