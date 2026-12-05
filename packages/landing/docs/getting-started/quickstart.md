---
title: Quickstart
order: 1
---

# Quickstart

## Try Wrapped in the browser

Open [Wrapped](https://hieudoanm.github.io/companion.github.com/apps/wrapped/)
and paste a GitHub token when prompted. Your year-in-review stats are computed
client-side — nothing is uploaded.

## Install the browser extension

```sh
curl -fsSL https://raw.githubusercontent.com/hieudoanm/companion.github.com/master/scripts/install.sh | bash
```

Then load the unpacked extension as the script describes (`chrome://extensions`
→ Developer mode → Load unpacked). See
[how to install the extension](../guides/how-to-install-extension.md) for
Firefox and legacy browsers.

## Install the CLI

Download `cli-github-<target-triple>` from the
[latest release](https://github.com/hieudoanm/companion.github.com/releases/latest)
and put it on your `PATH`. See the per-platform guides under
[Guides](../guides/how-to-install-cli-linux.md).

## Run the dashboard

```sh
export GITHUB_TOKEN=ghp_xxx   # or rely on `gh auth token`
github dashboard
```

Opens an interactive TUI with your repositories and open pull requests.
