# GitHub Companion — release notes

## Browser extension

**New tab links** — always open github.com links in a new tab.

- Intercepts plain left-clicks on `github.com`, `gist.github.com`, and
  `*.githubusercontent.com` links on any site.
- Ctrl/Cmd/Shift/Alt-click keeps the browser's native behaviour.
- Links already targeting `_blank` are left alone.
- Enable/disable toggle in the extension popup (persisted via `storage.sync`).

### Downloads

| Browser            | File                        |
| ------------------ | --------------------------- |
| Chrome / Edge      | `github-companion-v3.zip`   |
| Firefox ≥ 109      | `github-companion-v3.xpi`   |
| Legacy (MV2)       | `github-companion-v2.zip`   |
| Chrome Web Store   | `github-companion-v3.crx`   |

Or install straight from the repo:

```bash
curl -fsSL https://raw.githubusercontent.com/hieudoanm/github.com/master/scripts/install.sh | bash
```
