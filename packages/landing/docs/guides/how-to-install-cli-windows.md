---
title: Install the CLI on Windows
order: 14
---

# How to install the github CLI on Windows

For x86_64 Windows.

## Option 1: manual download

1. Open the
   [latest release](https://github.com/hieudoanm/companion.github.com/releases/latest)
   and download `cli-github-x86_64-pc-windows-msvc.exe`.
2. Rename it to `github.exe` and move it into a directory on your `PATH` (e.g.
   `%LOCALAPPDATA%\Programs\github\`).
3. Open a new terminal and verify:

   ```powershell
   github --version
   ```

## Option 2: build from source

```powershell
git clone https://github.com/hieudoanm/companion.github.com
cd github.com
cargo build --release -p github-cli
copy target\release\github.exe %LOCALAPPDATA%\Programs\github\
```

## Next step

Set a token — `GITHUB_TOKEN`, `GH_TOKEN`, or `gh auth token` — then run
`github dashboard`. See the [CLI reference](cli-reference.md).
