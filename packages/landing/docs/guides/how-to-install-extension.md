---
title: Install the browser extension
order: 10
---

# How to install GitHub Companion

GitHub Companion ships as two extension variants: **MV3** for Chrome, Edge,
Chromium, and Firefox ≥ 109, and **MV2** for older browsers without Manifest V3
support.

## Option 1: install script (recommended)

```sh
curl -fsSL https://raw.githubusercontent.com/hieudoanm/companion.github.com/master/scripts/install.sh | bash
```

Flags:

| Flag        | Installs                                   |
| ----------- | ------------------------------------------ |
| `--chrome`  | MV3 zip for Chrome/Edge/Chromium (default) |
| `--firefox` | MV3 `.xpi` for Firefox ≥ 109               |
| `--legacy`  | MV2 zip for older browsers                 |
| `--all`     | Both `--chrome` and `--firefox`            |

An optional `DEST` argument overrides the install directory.

### Chrome / Edge / Chromium

1. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
2. Enable **Developer mode**.
3. Click **Load unpacked** and pick the directory the script printed (default
   `~/.local/share/github.com/chrome-extension`).

### Firefox ≥ 109

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and pick the downloaded `.xpi`.

For a permanent install, drag the `.xpi` onto `about:addons` instead.

## Option 2: manual download

Grab the packages from the
[downloads](https://hieudoanm.github.io/companion.github.com/downloads/) page:

- `github-companion-v3.zip` — unpack and **Load unpacked** (Chrome/Edge)
- `github-companion-v3.xpi` — open in Firefox
- `github-companion-v2.zip` — unpack and **Load unpacked** (legacy browsers)

## Option 3: build from source

```sh
git clone https://github.com/hieudoanm/companion.github.com
cd github.com
pnpm install
./scripts/install-local.sh --all
```

`install-local.sh` builds both variants with webpack and installs from
`packages/extensions/browsers/download/`.

## Verify

Click any github.com link on an external site — it should open in a new tab. On
a `github.com/<owner>/<repo>` page you should see an owner-repositories link and
a CI badge next to the Public/Private badge.
