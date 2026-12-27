import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FLOATING_WIDGET_ID,
  mountFloatingWidget,
} from '@/features/floating-widget/widget';
import type { FloatingWidgetActions } from '@/features/floating-widget/widget';

const nextTick = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

const createActions = (): FloatingWidgetActions => ({
  backToTop: vi.fn(),
  refresh: vi.fn(),
  updateSetting: vi.fn(),
});

const shadow = (): ShadowRoot =>
  document.getElementById(FLOATING_WIDGET_ID)?.shadowRoot as ShadowRoot;

beforeEach(() => {
  document.body.innerHTML = '';
});

afterEach(() => {
  document.getElementById(FLOATING_WIDGET_ID)?.remove();
  vi.restoreAllMocks();
});

describe('mountFloatingWidget', () => {
  it('adds a fixed top-right circle with hidden GitHub Companion controls', () => {
    const controller = mountFloatingWidget(createActions());

    const host = document.getElementById(FLOATING_WIDGET_ID);
    expect(host).not.toBeNull();
    expect(host?.parentElement).toBe(document.body);
    expect(host?.style.position).toBe('fixed');
    expect(host?.style.top).toBe('20px');
    expect(host?.style.right).toBe('20px');

    const widget = shadow().querySelector('.widget');
    const launcher = shadow().querySelector<HTMLButtonElement>('.launcher');
    const panel = shadow().querySelector<HTMLElement>('.panel');
    expect(widget?.classList.contains('expanded')).toBe(false);
    expect(launcher?.textContent).toBe('☰');
    expect(launcher?.getAttribute('aria-label')).toBe(
      'GitHub Companion actions'
    );
    expect(launcher?.getAttribute('aria-expanded')).toBe('false');
    expect(panel?.hidden).toBe(true);
    expect(shadow().textContent).toContain('GitHub Companion');
    expect(shadow().textContent).toContain('How it works');
    expect(shadow().textContent).toContain('Open GitHub links in new tabs');

    const buttons = [
      ...shadow().querySelectorAll('.quick-row button'),
    ] as HTMLButtonElement[];
    expect(buttons.map((button) => button.textContent?.trim())).toEqual([
      '↑Back to Top',
      '⟳Refresh',
    ]);

    controller.unmount();
    expect(document.getElementById(FLOATING_WIDGET_ID)).toBeNull();
  });

  it('runs quick actions when their buttons are clicked', () => {
    const actions = createActions();
    const controller = mountFloatingWidget(actions);

    shadow()
      .querySelector<HTMLButtonElement>('button[data-action="backToTop"]')
      ?.click();
    shadow()
      .querySelector<HTMLButtonElement>('button[data-action="refresh"]')
      ?.click();

    expect(actions.backToTop).toHaveBeenCalledTimes(1);
    expect(actions.refresh).toHaveBeenCalledTimes(1);

    controller.unmount();
  });

  it('expands on hover and collapses when the mouse leaves', () => {
    const controller = mountFloatingWidget(createActions());
    const host = document.getElementById(FLOATING_WIDGET_ID) as HTMLElement;
    const widget = shadow().querySelector('.widget');
    const panel = shadow().querySelector<HTMLElement>('.panel');
    const launcher = shadow().querySelector<HTMLButtonElement>('.launcher');

    host.dispatchEvent(new MouseEvent('mouseenter'));
    expect(widget?.classList.contains('expanded')).toBe(true);
    expect(panel?.hidden).toBe(false);
    expect(launcher?.getAttribute('aria-expanded')).toBe('true');

    host.dispatchEvent(new MouseEvent('mouseleave'));
    expect(widget?.classList.contains('expanded')).toBe(false);
    expect(panel?.hidden).toBe(true);
    expect(launcher?.getAttribute('aria-expanded')).toBe('false');

    controller.unmount();
  });

  it('toggles expansion from the launcher for touch and keyboard users', () => {
    const controller = mountFloatingWidget(createActions());
    const widget = shadow().querySelector('.widget');
    const panel = shadow().querySelector<HTMLElement>('.panel');
    const launcher = shadow().querySelector<HTMLButtonElement>('.launcher');

    launcher?.click();
    expect(widget?.classList.contains('expanded')).toBe(true);
    expect(panel?.hidden).toBe(false);

    launcher?.click();
    expect(widget?.classList.contains('expanded')).toBe(false);
    expect(panel?.hidden).toBe(true);

    controller.unmount();
  });

  it('expands while focused and collapses after focus leaves the widget', async () => {
    const controller = mountFloatingWidget(createActions());
    const widget = shadow().querySelector('.widget') as HTMLElement;
    const panel = shadow().querySelector<HTMLElement>('.panel');

    widget.dispatchEvent(new FocusEvent('focusin'));
    expect(widget.classList.contains('expanded')).toBe(true);
    expect(panel?.hidden).toBe(false);

    widget.dispatchEvent(new FocusEvent('focusout'));
    await nextTick();
    expect(widget.classList.contains('expanded')).toBe(false);
    expect(panel?.hidden).toBe(true);

    controller.unmount();
  });

  it('initializes, updates, and reports the enabled setting', () => {
    const actions = createActions();
    const controller = mountFloatingWidget(actions, { enabled: false });
    const input = shadow().querySelector<HTMLInputElement>(
      'input[data-setting="enabled"]'
    ) as HTMLInputElement;

    expect(input.checked).toBe(false);

    controller.updateSettings({ enabled: true });
    expect(input.checked).toBe(true);

    input.click();
    expect(actions.updateSetting).toHaveBeenCalledWith('enabled', false);

    controller.unmount();
  });

  it('exposes status text for widget feedback', () => {
    const controller = mountFloatingWidget(createActions());
    const status = shadow().querySelector<HTMLElement>('.status');

    controller.setStatus('GitHub links open in new tabs; repo badges on.');
    expect(status?.textContent).toBe(
      'GitHub links open in new tabs; repo badges on.'
    );
    expect(status?.classList.contains('error')).toBe(false);

    controller.setStatus('Disabled — links behave normally.', true);
    expect(status?.textContent).toBe('Disabled — links behave normally.');
    expect(status?.classList.contains('error')).toBe(true);

    controller.unmount();
  });

  it('restores the widget if page rendering removes it', async () => {
    const controller = mountFloatingWidget(createActions());
    const host = document.getElementById(FLOATING_WIDGET_ID);

    host?.remove();
    await nextTick();

    expect(host?.isConnected).toBe(true);
    expect(document.getElementById(FLOATING_WIDGET_ID)).toBe(host);

    controller.unmount();
  });

  it('smoothly scrolls to the top with the default back-to-top action', () => {
    const scrollTo = vi
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);
    const controller = mountFloatingWidget();

    shadow()
      .querySelector<HTMLButtonElement>('button[data-action="backToTop"]')
      ?.click();

    expect(scrollTo).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'smooth',
    });

    controller.unmount();
  });

  it('moves into a replacement body element', async () => {
    const controller = mountFloatingWidget(createActions());
    const host = document.getElementById(FLOATING_WIDGET_ID);
    const replacementBody = document.createElement('body');

    document.documentElement.replaceChild(replacementBody, document.body);
    await nextTick();

    expect(host?.parentElement).toBe(replacementBody);

    controller.unmount();
  });

  it('replaces a stale widget instead of duplicating it', async () => {
    mountFloatingWidget(createActions());
    const controller = mountFloatingWidget(createActions());

    await nextTick();

    expect(document.querySelectorAll(`#${FLOATING_WIDGET_ID}`)).toHaveLength(1);

    controller.unmount();
  });
});
