export interface FloatingWidgetSettings {
  enabled: boolean;
}

export interface FloatingWidgetActions {
  backToTop: () => void;
  refresh: () => void;
  updateSetting: (key: keyof FloatingWidgetSettings, value: boolean) => void;
}

export interface FloatingWidgetController {
  unmount: () => void;
  updateSettings: (settings: Partial<FloatingWidgetSettings>) => void;
  setStatus: (message: string, isError?: boolean) => void;
}

export const FLOATING_WIDGET_ID = 'github-companion-floating-widget';

const defaultActions: FloatingWidgetActions = {
  backToTop: () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
  },
  refresh: () => {
    window.location.reload();
  },
  updateSetting: () => undefined,
};

const defaultSettings: FloatingWidgetSettings = {
  enabled: true,
};

let mountGeneration = 0;

const createButton = (
  action: string,
  label: string,
  icon: string
): HTMLButtonElement => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'action';
  button.dataset.action = action;
  button.setAttribute('aria-label', label);
  button.title = label;

  const iconElement = document.createElement('span');
  iconElement.className = 'icon';
  iconElement.setAttribute('aria-hidden', 'true');
  iconElement.textContent = icon;

  const labelElement = document.createElement('span');
  labelElement.textContent = label;

  button.append(iconElement, labelElement);
  return button;
};

const createToggle = (
  key: keyof FloatingWidgetSettings,
  label: string,
  checked: boolean
): HTMLLabelElement => {
  const row = document.createElement('label');
  row.className = 'toggle-row';

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = checked;
  input.dataset.setting = key;

  const text = document.createElement('span');
  text.textContent = label;

  row.append(input, text);
  return row;
};

const createHowItWorks = (): HTMLElement => {
  const section = document.createElement('section');
  section.className = 'how-it-works';

  const title = document.createElement('h2');
  title.textContent = 'How it works';

  const list = document.createElement('ul');
  for (const text of [
    'GitHub links on external sites open in a new tab.',
    'Modifier clicks keep your browser’s normal behaviour.',
    'Links already targeting a new tab are left alone.',
  ]) {
    const item = document.createElement('li');
    item.textContent = text;
    list.appendChild(item);
  }

  section.append(title, list);
  return section;
};

export const mountFloatingWidget = (
  actions: Partial<FloatingWidgetActions> = {},
  initialSettings: FloatingWidgetSettings = defaultSettings
): FloatingWidgetController => {
  const resolvedActions: FloatingWidgetActions = {
    ...defaultActions,
    ...actions,
  };
  const generation = ++mountGeneration;
  document.getElementById(FLOATING_WIDGET_ID)?.remove();

  const host = document.createElement('div');
  host.id = FLOATING_WIDGET_ID;
  host.style.cssText = [
    'all: initial',
    'display: block',
    'position: fixed',
    'top: 20px',
    'right: 20px',
    'z-index: 2147483647',
  ].join(';');

  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `
    .widget {
      box-sizing: border-box;
      display: flex;
      align-items: flex-end;
      flex-direction: column;
      width: 44px;
      height: 44px;
      padding: 5px;
      border: 1px solid rgba(22, 223, 255, 0.35);
      border-radius: 999px;
      background: rgba(2, 8, 19, 0.92);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
      backdrop-filter: blur(14px);
      color: #ededed;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    }

    .widget.expanded {
      width: max-content;
      min-width: 280px;
      max-width: min(340px, calc(100vw - 40px));
      height: auto;
      padding: 6px;
      border-radius: 18px;
    }

    .launcher {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      padding: 0;
      border: 0;
      border-radius: 999px;
      background: rgba(22, 223, 255, 0.1);
      color: #16dfff;
      font: 700 15px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      cursor: pointer;
    }

    .launcher:focus-visible {
      outline: 2px solid #16dfff;
      outline-offset: 2px;
    }

    .widget.expanded .launcher {
      background: rgba(22, 223, 255, 0.18);
      color: #8afaff;
    }

    .quick-row,
    .panel {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .panel {
      align-items: stretch;
      align-self: stretch;
      flex-direction: column;
      margin-top: 6px;
      padding-top: 10px;
      border-top: 1px solid rgba(22, 223, 255, 0.18);
    }

    .panel[hidden] {
      display: none;
    }

    .action {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 32px;
      padding: 7px 10px;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: #ededed;
      font: 500 11px/1 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      letter-spacing: 0.01em;
      white-space: nowrap;
      cursor: pointer;
      transition:
        background 150ms ease,
        color 150ms ease,
        transform 150ms ease;
    }

    .action:hover:not(:disabled) {
      background: rgba(22, 223, 255, 0.14);
      color: #8afaff;
      transform: translateY(-1px);
    }

    .action:active:not(:disabled) {
      transform: translateY(0);
    }

    .action:focus-visible,
    .toggle-row input:focus-visible {
      outline: 2px solid #16dfff;
      outline-offset: 2px;
    }

    .brand {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 3px 4px 7px;
    }

    .brand strong {
      color: #8afaff;
      font-size: 12px;
      letter-spacing: 0.02em;
    }

    .brand span,
    .section-title {
      color: #7d93ad;
      font-size: 9px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    .toggle-row {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 24px;
      color: #ededed;
      font-size: 11px;
      cursor: pointer;
      user-select: none;
    }

    .toggle-row input {
      width: 14px;
      height: 14px;
      margin: 0;
      accent-color: #008cff;
      cursor: pointer;
    }

    .how-it-works {
      padding: 4px;
    }

    .how-it-works h2 {
      margin: 0 0 5px;
      color: #7d93ad;
      font-size: 9px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    .how-it-works ul {
      display: flex;
      flex-direction: column;
      gap: 5px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .how-it-works li {
      position: relative;
      padding-left: 12px;
      color: #9eb0c3;
      font-size: 10px;
      line-height: 1.45;
    }

    .how-it-works li::before {
      position: absolute;
      top: 5px;
      left: 0;
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: #16dfff;
      content: '';
    }

    .status {
      min-height: 14px;
      margin: 0;
      color: #7d93ad;
      font-size: 10px;
      line-height: 1.4;
    }

    .status.error {
      color: #ff5d6c;
    }

    .icon {
      color: #16dfff;
      font-size: 13px;
      line-height: 1;
    }
  `;

  const widget = document.createElement('div');
  widget.className = 'widget';

  const launcherButton = document.createElement('button');
  launcherButton.type = 'button';
  launcherButton.className = 'launcher';
  launcherButton.textContent = '☰';
  launcherButton.setAttribute('aria-label', 'GitHub Companion actions');
  launcherButton.setAttribute('aria-expanded', 'false');
  launcherButton.title = 'GitHub Companion actions';

  const quickRow = document.createElement('div');
  quickRow.className = 'quick-row';
  quickRow.setAttribute('role', 'group');
  quickRow.setAttribute('aria-label', 'GitHub quick actions');

  const backToTopButton = createButton('backToTop', 'Back to Top', '↑');
  const refreshButton = createButton('refresh', 'Refresh', '⟳');
  quickRow.append(backToTopButton, refreshButton);

  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.hidden = true;

  const brand = document.createElement('div');
  brand.className = 'brand';
  const brandName = document.createElement('strong');
  brandName.textContent = 'GitHub Companion';
  const brandTag = document.createElement('span');
  brandTag.textContent = 'New tab links + repository tools';
  brand.append(brandName, brandTag);

  const enabledToggle = createToggle(
    'enabled',
    'Open GitHub links in new tabs',
    initialSettings.enabled
  );

  const status = document.createElement('p');
  status.className = 'status';
  status.setAttribute('role', 'status');

  panel.append(quickRow, brand, enabledToggle, createHowItWorks(), status);
  widget.append(launcherButton, panel);
  shadow.append(style, widget);

  const setExpanded = (expanded: boolean): void => {
    widget.classList.toggle('expanded', expanded);
    panel.hidden = !expanded;
    launcherButton.setAttribute('aria-expanded', String(expanded));
  };
  const handleLauncherClick = (): void => {
    setExpanded(panel.hidden !== false);
  };
  const handleMouseEnter = (): void => {
    setExpanded(true);
  };
  const handleMouseLeave = (): void => {
    setExpanded(false);
  };
  const handleFocusIn = (): void => {
    setExpanded(true);
  };
  const handleFocusOut = (): void => {
    setTimeout(() => {
      if (!shadow.activeElement && !host.matches(':hover')) setExpanded(false);
    }, 0);
  };

  backToTopButton.addEventListener('click', resolvedActions.backToTop);
  refreshButton.addEventListener('click', resolvedActions.refresh);
  launcherButton.addEventListener('click', handleLauncherClick);
  host.addEventListener('mouseenter', handleMouseEnter);
  host.addEventListener('mouseleave', handleMouseLeave);
  widget.addEventListener('focusin', handleFocusIn);
  widget.addEventListener('focusout', handleFocusOut);

  const input = enabledToggle.querySelector('input');
  input?.addEventListener('change', () => {
    resolvedActions.updateSetting('enabled', input.checked);
  });

  let observedBody: HTMLElement | null = null;
  const ensureMounted = (): void => {
    const parent = document.body ?? document.documentElement;
    if (!host.isConnected) parent.appendChild(host);
  };
  const observer = new MutationObserver(() => {
    if (generation !== mountGeneration) {
      observer.disconnect();
      return;
    }
    ensureMounted();
    if (document.body && observedBody !== document.body) {
      observedBody = document.body;
      observer.observe(document.body, { childList: true });
    }
  });

  ensureMounted();
  observer.observe(document.documentElement, { childList: true });
  if (document.body) {
    observedBody = document.body;
    observer.observe(document.body, { childList: true });
  }

  return {
    unmount: () => {
      observer.disconnect();
      backToTopButton.removeEventListener('click', resolvedActions.backToTop);
      refreshButton.removeEventListener('click', resolvedActions.refresh);
      launcherButton.removeEventListener('click', handleLauncherClick);
      host.removeEventListener('mouseenter', handleMouseEnter);
      host.removeEventListener('mouseleave', handleMouseLeave);
      widget.removeEventListener('focusin', handleFocusIn);
      widget.removeEventListener('focusout', handleFocusOut);
      host.remove();
    },
    updateSettings: (settings) => {
      if (input && settings.enabled !== undefined) {
        input.checked = settings.enabled;
      }
    },
    setStatus: (message, isError = false) => {
      status.textContent = message;
      status.classList.toggle('error', isError);
    },
  };
};
