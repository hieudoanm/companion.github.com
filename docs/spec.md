# Spec — always open GitHub links in a new tab

## Problem

GitHub links embedded in articles, READMEs, docs, and social sites navigate the
current tab away, losing scroll position and context.

## Behaviour

- A content script runs on `<all_urls>` at `document_idle`.
- On a plain left-click (`button === 0`, no `metaKey`/`ctrlKey`/`shiftKey`/
  `altKey`, not already `defaultPrevented`), the nearest `a[href]` ancestor of
  the click target is resolved.
- If the anchor's URL is `http(s)` on `github.com` or a subdomain
  (`gist.github.com`, `*.githubusercontent.com`, …), the default navigation is
  cancelled and `window.open(url, '_blank', 'noopener,noreferrer')` runs.
- Anchors with `target="_blank"` are skipped — the browser already opens them in
  a new tab.
- The feature can be disabled from the in-page floating widget; the flag
  persists in `storage.sync` under `enabled` (default: on).
- The floating widget and other visual GitHub UI mount only on `github.com`,
  `github.io`, and `githubusercontent.com` hosts (including subdomains).
  External sites still get click interception without any visible widget.

## Non-goals

- No middle-click/auxclick handling — the browser already opens those in a new
  tab.
- No keyboard-shortcut remapping, no tab stacking, no link rewriting.

## Surfaces

- MV3 (`typescript/dist/v3`): Chrome, Edge, Chromium, Firefox ≥ 109.
- MV2 (`typescript/dist/v2`): Firefox legacy / older Chrome.
- Floating widget (`typescript/src/features/floating-widget/widget.ts`): enable
  toggle, quick actions, status, and explainer copy. There is no toolbar popup.
